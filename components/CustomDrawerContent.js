import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';

const CustomDrawerContent = ({ navigation, userData, onLogout }) => {
  const isAdmin = userData.role === 1;

  const handleNavigation = (drawerScreen, tabScreen) => {
    if (tabScreen) {
      navigation.navigate(drawerScreen, { screen: tabScreen });
    } else {
      navigation.navigate(drawerScreen);
    }
    navigation.closeDrawer();
  };

  return (
    <DrawerContentScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {userData?.firstName?.[0]?.toUpperCase() || 'U'}{userData?.lastName?.[0]?.toUpperCase() || ''}
            </Text>
          </View>
          <View style={styles.userDetails}>
            <Text style={styles.username}>
              {`${userData?.firstName || ''} ${userData?.lastName || ''}`.trim() || 'User'}
            </Text>
            <Text style={styles.email}>{userData?.email || ''}</Text>
            {isAdmin && (
              <View style={styles.adminBadge}>
                <Text style={styles.adminBadgeText}>ADMIN</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      <View style={styles.menu}>
        <TouchableOpacity style={styles.menuItem} onPress={() => handleNavigation('Main', 'HomeTab')}>
          <Text style={styles.menuText}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem} onPress={() => handleNavigation('Main', 'ProfileTab')}>
          <Text style={styles.menuText}>Profile</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem} onPress={() => handleNavigation('SitePolicy')}>
          <Text style={styles.menuText}>Site Policy</Text>
        </TouchableOpacity>

        {isAdmin && (
          <>
            <View style={styles.divider} />
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeaderText}>ADMIN TOOLS</Text>
            </View>

            <TouchableOpacity style={styles.menuItem} onPress={() => handleNavigation('Main', 'DashboardTab')}>
              <Text style={styles.menuText}>Dashboard</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={() => handleNavigation('AdminManagePosts')}>
              <Text style={styles.menuText}>Manage Posts</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={() => handleNavigation('AdminManageUsers')}>
              <Text style={styles.menuText}>Manage Users</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={() => handleNavigation('AdminManageReports')}>
              <Text style={styles.menuText}>Manage Reports</Text>
            </TouchableOpacity>
          </>
        )}

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => { navigation.closeDrawer(); onLogout(); }}
        >
          <Text style={[styles.menuText, styles.logoutText]}>Logout</Text>
        </TouchableOpacity>
      </View>
    </DrawerContentScrollView>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#fff' 
  },
  header: { 
    backgroundColor: '#1a73e8', 
    padding: 20, 
    paddingTop: 50 
  },
  userInfo: { 
    flexDirection: 'row', 
    alignItems: 'center' 
  },
  avatar: { 
    width: 50, 
    height: 50, 
    borderRadius: 25, 
    backgroundColor: '#fff', 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginRight: 12 
  },
  avatarText: { 
    fontSize: 20, 
    fontWeight: 'bold', 
    color: '#1a73e8' 
  },
  userDetails: { 
    flex: 1 
  },
  username: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    color: '#fff', 
    marginBottom: 2 
  },
  email: { 
    fontSize: 12, 
    color: '#e3f2fd', 
    marginBottom: 5 
  },
  adminBadge: { 
    backgroundColor: '#ffd700', 
    paddingHorizontal: 8, 
    paddingVertical: 2, 
    borderRadius: 3, 
    alignSelf: 'flex-start' 
  },
  adminBadgeText: { 
    fontSize: 10, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  menu: { 
    paddingTop: 10 
  },
  sectionHeader: { 
    paddingHorizontal: 20, 
    paddingVertical: 10, 
    backgroundColor: '#f5f5f5' 
  },
  sectionHeaderText: { 
    fontSize: 12, 
    fontWeight: 'bold', 
    color: '#666', 
    letterSpacing: 1 
  },
  menuItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingVertical: 15, 
    paddingHorizontal: 20 
  },
  menuText: { 
    fontSize: 16, 
    color: '#333' 
  },
  logoutText: { 
    color: '#d32f2f' 
  },
  divider: { 
    height: 1, 
    backgroundColor: '#e0e0e0', 
    marginVertical: 10, 
    marginHorizontal: 20 
  },
});

export default CustomDrawerContent;
