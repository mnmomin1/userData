import {
  getUnsyncedUsers,
  getDeletedUsers,
  markUserAsSynced,
  permanentlyDeleteUser,
  getSyncStatus as getDbSyncStatus
} from '../databaseServices/databaseService';
import {
  addUserToFirebase,
  updateUserInFirebase,
  deleteUserFromFirebase,
  testFirebaseConnection
} from '../databaseServices/firebaseService';

let syncInterval = null;
let isSyncing = false;

// Perform actual sync
export const performSync = async () => {
  if (isSyncing) {
    console.log('[Sync] Sync already in progress');
    return;
  }

  isSyncing = true;
  console.log('[Sync] Starting sync...');

  try {
    // Check Firebase connection
    const isConnected = await testFirebaseConnection();
    if (!isConnected) {
      console.log('[Sync] Firebase not connected, skipping sync');
      isSyncing = false;
      return { success: false, error: 'Firebase not connected' };
    }

    let syncedCount = 0;
    let errorCount = 0;

    // Sync unsynced users (insert/update)
    const unsyncedUsers = await getUnsyncedUsers();
    console.log('[Sync] Found', unsyncedUsers.length, 'unsynced users');

    for (const user of unsyncedUsers) {
      try {
        if (user.firebase_id) {
          // Update existing user in Firebase
          await updateUserInFirebase(user.firebase_id, {
            Name: user.Name,
            Email: user.Email,
            Password: user.Password,
            Time: user.Time
          });
        } else {
          // Insert new user to Firebase
          const firebaseId = await addUserToFirebase({
            ID: user.ID,
            Name: user.Name,
            Email: user.Email,
            Password: user.Password,
            Time: user.Time
          });
          
          // Update local DB with Firebase ID
          await markUserAsSynced(user.ID, firebaseId);
        }
        
        syncedCount++;
        console.log('[Sync] Synced user:', user.ID);
      } catch (error) {
        errorCount++;
        console.error('[Sync] Error syncing user', user.ID, ':', error);
      }
    }

    // Sync deleted users
    const deletedUsers = await getDeletedUsers();
    console.log('[Sync] Found', deletedUsers.length, 'deleted users to sync');

    for (const user of deletedUsers) {
      try {
        if (user.firebase_id) {
          // Delete from Firebase
          await deleteUserFromFirebase(user.firebase_id);
        }
        
        // Remove from local DB
        await permanentlyDeleteUser(user.ID);
        syncedCount++;
        console.log('[Sync] Deleted user:', user.ID);
      } catch (error) {
        errorCount++;
        console.error('[Sync] Error deleting user', user.ID, ':', error);
      }
    }

    console.log(`[Sync] Sync complete. Success: ${syncedCount}, Errors: ${errorCount}`);
    return {
      success: true,
      syncedCount,
      errorCount,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error('[Sync] Sync failed:', error);
    return {
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  } finally {
    isSyncing = false;
  }
};

// Start auto-sync
export const startAutoSync = (intervalMs = 30000) => {
  console.log('[Sync] Starting auto-sync every', intervalMs, 'ms');
  
  if (syncInterval) {
    clearInterval(syncInterval);
  }

  syncInterval = setInterval(async () => {
    const status = await getDbSyncStatus();
    if (status.totalPending > 0) {
      console.log('[Sync] Auto-sync triggered:', status.totalPending, 'pending');
      await performSync();
    }
  }, intervalMs);

  // Return cleanup function
  return () => {
    console.log('[Sync] Stopping auto-sync');
    if (syncInterval) {
      clearInterval(syncInterval);
      syncInterval = null;
    }
  };
};

// Manual sync trigger
export const forceSync = async () => {
  console.log('[Sync] Manual sync triggered');
  return await performSync();
};

// Get sync status
export const getSyncStatus = async () => {
  try {
    const dbStatus = await getDbSyncStatus();
    const fbConnected = await testFirebaseConnection();
    
    return {
      ...dbStatus,
      firebaseConnected: fbConnected,
      isSyncing,
      autoSyncEnabled: !!syncInterval,
      lastUpdate: new Date().toLocaleTimeString()
    };
  } catch (error) {
    console.error('[Sync] Error getting sync status:', error);
    return {
      totalPending: 0,
      unsyncedCount: 0,
      deletedCount: 0,
      lastSyncTime: 'Error',
      firebaseConnected: false,
      isSyncing: false,
      autoSyncEnabled: false,
      lastUpdate: new Date().toLocaleTimeString(),
      error: error.message
    };
  }
};

// Stop auto-sync
export const stopAutoSync = () => {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
    console.log('[Sync] Auto-sync stopped');
  }
};