use aurora_primitives::{Hash, Slot};
use parking_lot::RwLock;
use std::collections::HashMap;
use std::sync::Arc;
use thiserror::Error;

#[derive(Error, Debug)]
pub enum StorageError {
    #[error("Key not found in database")]
    NotFound,
    #[error("Serialization error: {0}")]
    Serialization(String),
    #[error("Database error: {0}")]
    DatabaseError(String),
}

/// Generic Key-Value Storage trait supporting RocksDB, Sled, or in-memory
pub trait KeyValueStore: Send + Sync {
    fn get(&self, column_family: &str, key: &[u8]) -> Result<Option<Vec<u8>>, StorageError>;
    fn put(&self, column_family: &str, key: &[u8], value: &[u8]) -> Result<(), StorageError>;
    fn delete(&self, column_family: &str, key: &[u8]) -> Result<(), StorageError>;
    fn batch_write(&self, operations: Vec<(String, Vec<u8>, Option<Vec<u8>>)>) -> Result<(), StorageError>;
}

/// Thread-safe in-memory store for devnet / test environments
#[derive(Clone, Default)]
pub struct MemoryStorage {
    data: Arc<RwLock<HashMap<String, HashMap<Vec<u8>, Vec<u8>>>>>,
}

impl MemoryStorage {
    pub fn new() -> Self {
        Self {
            data: Arc::new(RwLock::new(HashMap::new())),
        }
    }
}

impl KeyValueStore for MemoryStorage {
    fn get(&self, column_family: &str, key: &[u8]) -> Result<Option<Vec<u8>>, StorageError> {
        let lock = self.data.read();
        Ok(lock.get(column_family).and_then(|cf| cf.get(key).cloned()))
    }

    fn put(&self, column_family: &str, key: &[u8], value: &[u8]) -> Result<(), StorageError> {
        let mut lock = self.data.write();
        lock.entry(column_family.to_string())
            .or_default()
            .insert(key.to_vec(), value.to_vec());
        Ok(())
    }

    fn delete(&self, column_family: &str, key: &[u8]) -> Result<(), StorageError> {
        let mut lock = self.data.write();
        if let Some(cf) = lock.get_mut(column_family) {
            cf.remove(key);
        }
        Ok(())
    }

    fn batch_write(&self, operations: Vec<(String, Vec<u8>, Option<Vec<u8>>)>) -> Result<(), StorageError> {
        let mut lock = self.data.write();
        for (cf, key, val) in operations {
            let cf_map = lock.entry(cf).or_default();
            if let Some(v) = val {
                cf_map.insert(key, v);
            } else {
                cf_map.remove(&key);
            }
        }
        Ok(())
    }
}
