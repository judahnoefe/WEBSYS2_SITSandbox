//unused
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

const Footer = ({ 
  activeTab, 
  onHomePress, 
  onAddPostPress,
  onAdminDashboardPress, 
  onProfilePress 
}) => {
  return (
    <View style={styles.footer}>
      <TouchableOpacity 
        style={styles.footerButton}
        onPress={onHomePress}
      >
        <Text style={[
          styles.footerIcon,
          activeTab === 'home' && styles.activeIcon
        ]}>
          🏠
        </Text>
        <Text style={[
          styles.footerText,
          activeTab === 'home' && styles.activeText
        ]}>
          Home
        </Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={styles.footerButton}
        onPress={onAddPostPress}
      >
        <View style={styles.addButton}>
          <Text style={styles.addButtonText}>+</Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity 
        style={styles.footerButton}
        onPress={onAdminDashboardPress}
      >
        <Text style={[
          styles.footerIcon,
          activeTab === 'adminDashboard' && styles.activeIcon
        ]}>
          📊
        </Text>
        <Text style={[
          styles.footerText,
          activeTab === 'adminDashboard' && styles.activeText
        ]}>
          Dashboard
        </Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={styles.footerButton}
        onPress={onProfilePress}
      >
        <Text style={[
          styles.footerIcon,
          activeTab === 'profile' && styles.activeIcon
        ]}>
          👤
        </Text>
        <Text style={[
          styles.footerText,
          activeTab === 'profile' && styles.activeText
        ]}>
          Profile
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingVertical: 10,
    paddingBottom: 15,
  },
  footerButton: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  footerIcon: {
    fontSize: 24,
    marginBottom: 2,
    color: '#666',
  },
  footerText: {
    fontSize: 12,
    color: '#666',
  },
  activeIcon: {
    color: '#1a73e8',
  },
  activeText: {
    color: '#1a73e8',
    fontWeight: 'bold',
  },
  addButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -20,
  },
  addButtonText: {
    fontSize: 32,
    color: '#fff',
    fontWeight: 'bold',
  },
});

export default Footer;
