import React, { useState, useEffect } from 'react';
import { View, StyleSheet, FlatList, Alert } from 'react-native';
import { Card, Text, Button, IconButton } from 'react-native-paper';
import { initDatabase, getAllUsers, deleteUser } from '../../databaseServices/databaseService';

export default function ListScreen({ navigation }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setupDatabase();
  }, []);

  // Refresh data when screen comes into focus
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchUsers();
    });

    return unsubscribe;
  }, [navigation]);

  const setupDatabase = async () => {
    try {
      await initDatabase();
      await fetchUsers();
    } catch (error) {
      console.error('Database setup error:', error);
      Alert.alert('Error', 'Failed to initialize database');
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const result = await getAllUsers();
      setUsers(result);
      setLoading(false);
    } catch (error) {
      console.error('Fetch users error:', error);
      Alert.alert('Error', 'Failed to fetch users: ' + error.message);
      setLoading(false);
    }
  };

  const handleEditUser = (user) => {
    navigation.navigate('Main', { user: user });
  };

  const handleDeleteUser = async (id) => {
    Alert.alert(
      'Delete User',
      'Are you sure you want to delete this user?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteUser(id);
              await fetchUsers();
              Alert.alert('Success', 'User deleted successfully');
            } catch (error) {
              console.error('Delete error:', error);
              Alert.alert('Error', 'Failed to delete user: ' + error.message);
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }) => (
    <Card style={styles.card}>
      <Card.Content>
        <View style={styles.cardHeader}>
          <Text variant="titleLarge" style={styles.name}>{item.Name}</Text>
          <View style={styles.actionButtons}>
            <IconButton
              icon="pencil"
              iconColor="#1976d2"
              size={24}
              onPress={() => handleEditUser(item)}
            />
            <IconButton
              icon="delete"
              iconColor="#d32f2f"
              size={24}
              onPress={() => handleDeleteUser(item.ID)}
            />
          </View>
        </View>
        
        <View style={styles.infoRow}>
          <Text variant="labelMedium" style={styles.label}>Email:</Text>
          <Text variant="bodyMedium" style={styles.value}>{item.Email}</Text>
        </View>
        
        <View style={styles.infoRow}>
          <Text variant="labelMedium" style={styles.label}>Password:</Text>
          <Text variant="bodyMedium" style={styles.value}>{'•'.repeat(item.Password.length)}</Text>
        </View>
        
        <View style={styles.infoRow}>
          <Text variant="labelMedium" style={styles.label}>Time:</Text>
          <Text variant="bodyMedium" style={styles.value}>{item.Time}</Text>
        </View>
      </Card.Content>
    </Card>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text variant="headlineMedium" style={styles.title}>User List</Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          {users.length} {users.length === 1 ? 'user' : 'users'} found
        </Text>
      </View>

      {loading ? (
        <View style={styles.centerContent}>
          <Text>Loading...</Text>
        </View>
      ) : users.length === 0 ? (
        <View style={styles.centerContent}>
          <Text variant="bodyLarge" style={styles.emptyText}>No users found</Text>
          <Button 
            mode="contained" 
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            Add First User
          </Button>
        </View>
      ) : (
        <FlatList
          data={users}
          renderItem={renderItem}
          keyExtractor={(item) => item.ID.toString()}
          contentContainerStyle={styles.listContainer}
          refreshing={loading}
          onRefresh={fetchUsers}
        />
      )}

      <Button 
        mode="contained" 
        onPress={() => navigation.goBack()}
        style={styles.floatingButton}
      >
        Back to Main
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    padding: 20,
    backgroundColor: '#6200ee',
    paddingTop: 40,
  },
  title: {
    color: '#fff',
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#fff',
    marginTop: 4,
    opacity: 0.9,
  },
  listContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  card: {
    marginBottom: 12,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  name: {
    fontWeight: 'bold',
    flex: 1,
  },
  actionButtons: {
    flexDirection: 'row',
  },
  infoRow: {
    flexDirection: 'row',
    marginBottom: 8,
    alignItems: 'center',
  },
  label: {
    fontWeight: 'bold',
    marginRight: 8,
    width: 80,
    color: '#666',
  },
  value: {
    flex: 1,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  emptyText: {
    color: '#666',
    marginBottom: 20,
  },
  backButton: {
    marginTop: 16,
  },
  floatingButton: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
  },
});