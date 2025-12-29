import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  RefreshControl,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Button, TextInput, Card, Text, ActivityIndicator } from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';

import {
  initDatabase,
  insertUser,
  updateUser
} from '../../databaseServices/databaseService';

import {
  startAutoSync,
  getSyncStatus,
  forceSync
} from '../../syncService/syncService';

import { testFirebaseConnection } from '../../databaseServices/firebaseService';

export default function MainScreen({ navigation, route }) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [time, setTime] = useState('');

  const [editMode, setEditMode] = useState(false);
  const [editUserId, setEditUserId] = useState(null);

  const [dbReady, setDbReady] = useState(false);
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState({
    totalPending: 0,
    unsyncedCount: 0,
    deletedCount: 0,
    lastSyncTime: 'Never',
    firebaseConnected: false,
    isSyncing: false,
    autoSyncEnabled: false
  });
  const [syncing, setSyncing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [initializing, setInitializing] = useState(true);

  const cleanupRef = useRef(null);
  const intervalRef = useRef(null);

  // Initialize app
  const initApp = useCallback(async () => {
    console.log('[MainScreen] Initializing app...');
    setInitializing(true);
    
    try {
      // Step 1: Initialize database
      console.log('[MainScreen] Step 1: Initializing database...');
      await initDatabase();
      setDbReady(true);
      console.log('[MainScreen] Database ready');

      // Step 2: Test Firebase connection
      console.log('[MainScreen] Step 2: Testing Firebase...');
      const fbConnected = await testFirebaseConnection();
      setFirebaseReady(fbConnected);
      console.log('[MainScreen] Firebase:', fbConnected ? 'Connected' : 'Disconnected');

      // Step 3: Start auto-sync
      console.log('[MainScreen] Step 3: Starting auto-sync...');
      cleanupRef.current = startAutoSync(30000);

      // Step 4: Load initial sync status
      console.log('[MainScreen] Step 4: Loading sync status...');
      await loadSyncStatus();

      // Step 5: Start status polling
      console.log('[MainScreen] Step 5: Starting status polling...');
      intervalRef.current = setInterval(loadSyncStatus, 5000);

      console.log('[MainScreen] App initialized successfully');
    } catch (error) {
      console.error('[MainScreen] App initialization failed:', error);
      Alert.alert(
        'Initialization Error',
        'Failed to initialize the application. Please restart the app.',
        [{ text: 'OK' }]
      );
    } finally {
      setInitializing(false);
      setLoading(false);
    }
  }, []);

  // Load sync status
  const loadSyncStatus = useCallback(async () => {
    try {
      const status = await getSyncStatus();
      setSyncStatus(status);
      setFirebaseReady(status.firebaseConnected);
    } catch (error) {
      console.error('[MainScreen] Failed to load sync status:', error);
      // Don't show alert for background updates
    }
  }, []);

  // Handle refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadSyncStatus();
    setRefreshing(false);
  }, [loadSyncStatus]);

  // Handle form submission
  const saveUser = async () => {
    if (!name.trim() || !email.trim() || !password.trim() || !time.trim()) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    try {
      setSyncing(true);
      
      if (editMode) {
        await updateUser(editUserId, name, email, password, time);
        Alert.alert('Success', 'User updated successfully');
      } else {
        await insertUser(name, email, password, time);
        Alert.alert('Success', 'User saved successfully');
      }

      resetForm();
      await loadSyncStatus();
    } catch (error) {
      console.error('[MainScreen] Save user error:', error);
      Alert.alert('Error', 'Failed to save user. Please try again.');
    } finally {
      setSyncing(false);
    }
  };

  // Reset form
  const resetForm = () => {
    setName('');
    setEmail('');
    setPassword('');
    setTime('');
    setEditMode(false);
    setEditUserId(null);
    setShowForm(false);
    navigation.setParams({ user: undefined });
  };

  // Manual sync
  const manualSync = async () => {
    if (syncing) return;
    
    setSyncing(true);
    try {
      const result = await forceSync();
      await loadSyncStatus();
      
      if (result.success) {
        Alert.alert(
          'Sync Complete',
          `Synced ${result.syncedCount} items${result.errorCount > 0 ? ` with ${result.errorCount} errors` : ''}`
        );
      } else {
        Alert.alert('Sync Failed', result.error || 'Unknown error');
      }
    } catch (error) {
      console.error('[MainScreen] Manual sync error:', error);
      Alert.alert('Sync Error', 'Failed to sync data');
    } finally {
      setSyncing(false);
    }
  };

  // Handle route params for editing
  useEffect(() => {
    if (route.params?.user) {
      const user = route.params.user;
      setName(user.Name || '');
      setEmail(user.Email || '');
      setPassword(user.Password || '');
      setTime(user.Time || '');
      setEditUserId(user.ID);
      setEditMode(true);
      setShowForm(true);
    }
  }, [route.params?.user]);

  // Initialize on mount
  useEffect(() => {
    initApp();
    
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [initApp]);

  // Loading screen
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" animating={initializing} />
        <Text style={styles.loadingText}>
          {initializing ? 'Initializing...' : 'Loading...'}
        </Text>
        {!firebaseReady && (
          <Text style={styles.warningText}>
            Firebase connection pending
          </Text>
        )}
      </View>
    );
  }

  // Home screen
  if (!showForm) {
    return (
      <View style={styles.container}>
        <Card style={styles.card}>
          <Card.Content>
            <View style={styles.statusBanner}>
              <View style={styles.statusRow}>
                <View style={[
                  styles.statusDot,
                  { backgroundColor: firebaseReady ? '#4CAF50' : '#F44336' }
                ]} />
                <Text style={styles.statusText}>
                  Firebase: {firebaseReady ? 'Connected' : 'Disconnected'}
                </Text>
              </View>
              
              <View style={styles.statusRow}>
                <View style={[
                  styles.statusDot,
                  { backgroundColor: dbReady ? '#4CAF50' : '#F44336' }
                ]} />
                <Text style={styles.statusText}>
                  Database: {dbReady ? 'Ready' : 'Not Ready'}
                </Text>
              </View>
              
              <Text style={styles.pendingText}>
                Pending Sync: {syncStatus.totalPending || 0}
                {syncStatus.totalPending > 0 && ` (${syncStatus.unsyncedCount} new/updated, ${syncStatus.deletedCount} deleted)`}
              </Text>
            </View>

            {!firebaseReady && (
              <View style={styles.warningBanner}>
                <Text style={styles.warningText}>
                  Firebase is disconnected. Sync features are limited.
                </Text>
              </View>
            )}

            <Button
              mode="contained"
              onPress={() => setShowForm(true)}
              style={styles.button}
              icon="account-plus"
            >
              Add User
            </Button>

            <Button
              mode="outlined"
              onPress={() => navigation.navigate('List')}
              style={styles.button}
              icon="view-list"
            >
              View Users
            </Button>

            <Button
              mode="outlined"
              onPress={manualSync}
              loading={syncing}
              disabled={!firebaseReady || syncing || syncStatus.totalPending === 0}
              style={[styles.button, styles.syncButton]}
              icon="sync"
            >
              {syncing ? 'Syncing...' : 'Manual Sync'}
            </Button>

            <View style={styles.statusDetails}>
              <Text style={styles.statusDetailText}>
                Last sync: {syncStatus.lastSyncTime}
              </Text>
              <Text style={styles.statusDetailText}>
                Auto sync: {syncStatus.autoSyncEnabled ? 'Enabled' : 'Disabled'}
              </Text>
              <Text style={styles.statusDetailText}>
                Status: {syncStatus.isSyncing ? 'Syncing...' : 'Idle'}
              </Text>
            </View>
          </Card.Content>
        </Card>
      </View>
    );
  }

  // Form screen
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#2196F3']}
          />
        }
      >
        <Card style={styles.card}>
          <Card.Content>
            <Text style={styles.cardTitle}>
              {editMode ? 'Edit User' : 'Add New User'}
            </Text>

            <TextInput
              label="Name *"
              value={name}
              onChangeText={setName}
              style={styles.input}
              mode="outlined"
              autoCapitalize="words"
            />
            
            <TextInput
              label="Email *"
              value={email}
              onChangeText={setEmail}
              style={styles.input}
              mode="outlined"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            
            <TextInput
              label="Password *"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              style={styles.input}
              mode="outlined"
              autoCapitalize="none"
            />
            
            <TextInput
              label="Time *"
              value={time}
              onChangeText={setTime}
              style={styles.input}
              mode="outlined"
              placeholder="HH:MM"
              keyboardType="numbers-and-punctuation"
            />

            <Button
              mode="contained"
              onPress={saveUser}
              style={styles.button}
              disabled={!name || !email || !password || !time || syncing}
              loading={syncing}
              icon={editMode ? 'account-edit' : 'content-save'}
            >
              {editMode ? 'Update User' : 'Save User'}
            </Button>

            <Button
              mode="outlined"
              onPress={resetForm}
              style={styles.button}
              disabled={syncing}
              icon="close"
            >
              Cancel
            </Button>
          </Card.Content>
        </Card>
      </ScrollView>
      <StatusBar style="auto" />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  center: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    elevation: 4,
    borderRadius: 12,
    backgroundColor: 'white',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  input: {
    marginBottom: 16,
    backgroundColor: 'white',
  },
  button: {
    marginTop: 8,
    borderRadius: 8,
    paddingVertical: 6,
  },
  syncButton: {
    borderColor: '#2196F3',
    borderWidth: 1,
  },
  statusBanner: {
    padding: 16,
    borderRadius: 8,
    marginBottom: 20,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 10,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  pendingText: {
    fontSize: 13,
    color: '#666',
    marginTop: 8,
    fontStyle: 'italic',
  },
  warningBanner: {
    backgroundColor: '#fff3cd',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#ffc107',
  },
  warningText: {
    color: '#856404',
    textAlign: 'center',
    fontSize: 13,
  },
  statusDetails: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  statusDetailText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 6,
  },
  loadingText: {
    marginTop: 20,
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
});