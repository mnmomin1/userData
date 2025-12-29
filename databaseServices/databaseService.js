import * as SQLite from 'expo-sqlite';

let db = null;
let initPromise = null;

// Initialize database with proper async handling
export const initDatabase = async () => {
  if (initPromise) {
    return initPromise;
  }
  
  initPromise = (async () => {
    try {
      console.log('[Database] Opening database...');
      db = await SQLite.openDatabaseAsync('MainDB.db');
      
      console.log('[Database] Creating table...');
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS Users (
          ID INTEGER PRIMARY KEY AUTOINCREMENT,
          Name TEXT NOT NULL,
          Email TEXT NOT NULL,
          Password TEXT NOT NULL,
          Time TEXT NOT NULL,
          synced INTEGER DEFAULT 0,
          firebase_id TEXT,
          deleted INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
      `);
      
      console.log('[Database] Initialization complete');
      return db;
    } catch (error) {
      console.error('[Database] Initialization failed:', error);
      initPromise = null;
      db = null;
      throw error;
    }
  })();
  
  return initPromise;
};

// Get database instance with initialization guarantee
const getDb = async () => {
  if (!db) {
    console.log('[Database] DB not ready, initializing...');
    await initDatabase();
  }
  if (!db) {
    throw new Error('Database failed to initialize');
  }
  return db;
};

// Database operations
export const insertUser = async (name, email, password, time) => {
  try {
    const database = await getDb();
    const result = await database.runAsync(
      'INSERT INTO Users (Name, Email, Password, Time, synced) VALUES (?, ?, ?, ?, 0)',
      [name, email, password, time]
    );
    console.log('[Database] User inserted, ID:', result.lastInsertRowId);
    return result;
  } catch (error) {
    console.error('[Database] Error inserting user:', error);
    throw error;
  }
};

export const updateUser = async (id, name, email, password, time) => {
  try {
    const database = await getDb();
    const result = await database.runAsync(
      'UPDATE Users SET Name=?, Email=?, Password=?, Time=?, synced=0 WHERE ID=?',
      [name, email, password, time, id]
    );
    console.log('[Database] User updated, ID:', id);
    return result;
  } catch (error) {
    console.error('[Database] Error updating user:', error);
    throw error;
  }
};

export const getAllUsers = async () => {
  try {
    const database = await getDb();
    const users = await database.getAllAsync(`
      SELECT * FROM Users 
      WHERE deleted = 0 
      ORDER BY ID DESC
    `);
    console.log('[Database] Retrieved', users.length, 'users');
    return users;
  } catch (error) {
    console.error('[Database] Error getting all users:', error);
    throw error;
  }
};

export const getUserById = async (id) => {
  try {
    const database = await getDb();
    const result = await database.getAllAsync(
      'SELECT * FROM Users WHERE ID = ? AND deleted = 0',
      [id]
    );
    return result.length > 0 ? result[0] : null;
  } catch (error) {
    console.error('[Database] Error getting user by ID:', error);
    throw error;
  }
};

export const deleteUser = async (id) => {
  try {
    const database = await getDb();
    await database.runAsync(
      'UPDATE Users SET deleted = 1, synced = 0 WHERE ID = ?',
      [id]
    );
    console.log('[Database] User marked as deleted, ID:', id);
  } catch (error) {
    console.error('[Database] Error deleting user:', error);
    throw error;
  }
};

export const getUnsyncedUsers = async () => {
  try {
    const database = await getDb();
    return await database.getAllAsync(
      'SELECT * FROM Users WHERE synced = 0 AND deleted = 0'
    );
  } catch (error) {
    console.error('[Database] Error getting unsynced users:', error);
    throw error;
  }
};

export const getDeletedUsers = async () => {
  try {
    const database = await getDb();
    return await database.getAllAsync(
      'SELECT * FROM Users WHERE deleted = 1'
    );
  } catch (error) {
    console.error('[Database] Error getting deleted users:', error);
    throw error;
  }
};

export const markUserAsSynced = async (id, firebaseId) => {
  try {
    const database = await getDb();
    await database.runAsync(
      'UPDATE Users SET synced = 1, firebase_id = ? WHERE ID = ?',
      [firebaseId, id]
    );
    console.log('[Database] User marked as synced, ID:', id);
  } catch (error) {
    console.error('[Database] Error marking user as synced:', error);
    throw error;
  }
};

export const permanentlyDeleteUser = async (id) => {
  try {
    const database = await getDb();
    await database.runAsync('DELETE FROM Users WHERE ID = ?', [id]);
    console.log('[Database] User permanently deleted, ID:', id);
  } catch (error) {
    console.error('[Database] Error permanently deleting user:', error);
    throw error;
  }
};

// Get sync status summary
export const getSyncStatus = async () => {
  try {
    const database = await getDb();
    
    const [unsyncedResult, deletedResult, lastSyncResult] = await Promise.all([
      database.getFirstAsync('SELECT COUNT(*) as count FROM Users WHERE synced = 0 AND deleted = 0'),
      database.getFirstAsync('SELECT COUNT(*) as count FROM Users WHERE deleted = 1'),
      database.getFirstAsync('SELECT MAX(created_at) as lastSync FROM Users WHERE synced = 1')
    ]);
    
    return {
      totalPending: (unsyncedResult?.count || 0) + (deletedResult?.count || 0),
      unsyncedCount: unsyncedResult?.count || 0,
      deletedCount: deletedResult?.count || 0,
      lastSyncTime: lastSyncResult?.lastSync || 'Never',
      dbReady: true
    };
  } catch (error) {
    console.error('[Database] Error getting sync status:', error);
    return {
      totalPending: 0,
      unsyncedCount: 0,
      deletedCount: 0,
      lastSyncTime: 'Error',
      dbReady: false
    };
  }
};

// Clear database for testing
export const clearDatabase = async () => {
  try {
    const database = await getDb();
    await database.execAsync('DELETE FROM Users');
    await database.execAsync('DELETE FROM sqlite_sequence WHERE name="Users"');
    console.log('[Database] Database cleared');
  } catch (error) {
    console.error('[Database] Error clearing database:', error);
    throw error;
  }
};