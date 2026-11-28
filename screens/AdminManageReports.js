import React, { useState, useEffect } from 'react';
import {
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  ActivityIndicator,
  Alert, 
  FlatList, 
  TextInput, 
  RefreshControl, 
  Platform,
  BackHandler
} from 'react-native';
import { collection, getDocs, query, limit, startAfter, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Ionicons } from '@expo/vector-icons';

const PAGE_SIZE = 10;

const showAlert = (title, message) => {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message);
};

const AdminManageReports = ({ navigation }) => {
  const [reports, setReports] = useState([]);
  const [allReports, setAllReports] = useState([]);
  const [groupedReports, setGroupedReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => { loadReports(true); }, []);

  useEffect(() => {
    const grouped = allReports.reduce((acc, report) => {
      let key;
      if (report.reportType === 'user') key = `user_${report.reportedUserId}`;
      else key = `${report.reportType}_${report.reportedItemId}`;

      if (!acc[key]) {
        acc[key] = { key, reportType: report.reportType, reportedItemId: report.reportedItemId, reportedUserId: report.reportedUserId, postId: report.postId, reports: [], pendingCount: 0, resolvedCount: 0, dismissedCount: 0, latestReport: report, earliestReport: report };
      }

      acc[key].reports.push(report);
      if (report.status === 'pending') acc[key].pendingCount++;
      else if (report.status === 'resolved') acc[key].resolvedCount++;
      else if (report.status === 'dismissed') acc[key].dismissedCount++;

      const reportDate = report.createdAt?.toDate?.() || new Date(report.createdAt);
      const latestDate = acc[key].latestReport.createdAt?.toDate?.() || new Date(acc[key].latestReport.createdAt);
      const earliestDate = acc[key].earliestReport.createdAt?.toDate?.() || new Date(acc[key].earliestReport.createdAt);
      if (reportDate > latestDate) acc[key].latestReport = report;
      if (reportDate < earliestDate) acc[key].earliestReport = report;

      return acc;
    }, {});

    const groupedArray = Object.values(grouped);
    groupedArray.sort((a, b) => {
      const dateA = a.latestReport.createdAt?.toDate?.() || new Date(a.latestReport.createdAt);
      const dateB = b.latestReport.createdAt?.toDate?.() || new Date(b.latestReport.createdAt);
      return dateB - dateA;
    });
    setGroupedReports(groupedArray);
  }, [allReports]);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setReports(groupedReports);
    } else {
      const filtered = groupedReports.filter((group) =>
        group.reportType.toLowerCase().includes(searchQuery.toLowerCase()) ||
        group.reports.some((report) =>
          report.reason.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (report.customReason && report.customReason.toLowerCase().includes(searchQuery.toLowerCase())) ||
          report.status.toLowerCase().includes(searchQuery.toLowerCase())
        )
      );
      setReports(filtered);
    }
  }, [searchQuery, groupedReports]);

  const loadReports = async (reset = false) => {
    if (reset) setLoading(true);
    try {
      const reportsRef = collection(db, 'reports');
      const constraints = [orderBy('createdAt', 'desc'), limit(PAGE_SIZE)];
      if (!reset && lastDoc) constraints.push(startAfter(lastDoc));

      const snap = await getDocs(query(reportsRef, ...constraints));
      const reportsData = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

      if (reset) {
        setAllReports(reportsData);
      } else {
        setAllReports((prev) => [...prev, ...reportsData]);
      }

      setLastDoc(snap.docs[snap.docs.length - 1]);
      setHasMore(snap.docs.length === PAGE_SIZE);
    } catch (err) {
      console.error('Error loading reports:', err);
      showAlert('Error', 'Failed to load reports. Please ensure you have admin permissions.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => { setRefreshing(true); setSearchQuery(''); loadReports(true); };
  const loadMore = () => { if (hasMore && !loading && searchQuery.trim() === '') loadReports(); };

  const formatDate = (ts) => {
    if (!ts) return 'N/A';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString();
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#ff9800';
      case 'under-review': return '#2196F3';
      case 'resolved': return '#4CAF50';
      case 'dismissed': return '#9e9e9e';
      default: return '#000';
    }
  };

  const pendingCount = groupedReports.filter((g) => g.pendingCount > 0).length;

  const handleBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Main', { screen: 'DashboardTab' });
  };

    useEffect(() => {
      const onBackPress = () => {
        handleBack();
        return true; // Prevents default behavior
      };
      BackHandler.addEventListener('hardwareBackPress', onBackPress);
      // return () => subscription.remove();
    }, []);
  

  const renderReport = ({ item }) => {
    const totalReports = item.reports.length;
    const primaryStatus = item.pendingCount > 0 ? 'pending' : item.resolvedCount > 0 ? 'resolved' : 'dismissed';
    return (
      <TouchableOpacity
        style={styles.reportCard}
        onPress={() => navigation.navigate('AdminViewReportDetails', {
          reportedItemId: item.reportedItemId,
          reportedUserId: item.reportedUserId,
          reportType: item.reportType,
          postId: item.postId,
          source: 'AdminManageReports',
        })}
      >
        <View style={[styles.statusIndicator, { backgroundColor: getStatusColor(primaryStatus) }]} />
        <View style={styles.reportContent}>
          <View style={styles.reportHeader}>
            <View style={styles.reportTypeContainer}>
              <Text style={styles.reportTypeIcon}>
                {item.reportType === 'post' ? <Ionicons name="create-outline" size={20} /> :
                 item.reportType === 'comment' ? <Ionicons name="chatbubble-outline" size={20} /> :
                 <Ionicons name="person-outline" size={20} />}
              </Text>
              <Text style={styles.reportType}>
                {item.reportType.charAt(0).toUpperCase() + item.reportType.slice(1)}
              </Text>
            </View>
            <View style={styles.reportCountBadge}>
              <Text style={styles.reportCountText}>{totalReports} report{totalReports > 1 ? 's' : ''}</Text>
            </View>
          </View>

          <View style={styles.statusBreakdown}>
            {item.pendingCount > 0 && <View style={[styles.miniStatusBadge, { backgroundColor: '#ff9800' }]}><Text style={styles.miniStatusText}>{item.pendingCount} pending</Text></View>}
            {item.resolvedCount > 0 && <View style={[styles.miniStatusBadge, { backgroundColor: '#4CAF50' }]}><Text style={styles.miniStatusText}>{item.resolvedCount} resolved</Text></View>}
            {item.dismissedCount > 0 && <View style={[styles.miniStatusBadge, { backgroundColor: '#9e9e9e' }]}><Text style={styles.miniStatusText}>{item.dismissedCount} dismissed</Text></View>}
          </View>

          <Text style={styles.reportReason} numberOfLines={2}>
            Most recent: {item.latestReport.reason}
            {item.latestReport.customReason && ` - ${item.latestReport.customReason}`}
          </Text>

          <View style={styles.reportMeta}>
            <Text style={styles.reportDate}>Latest: {formatDate(item.latestReport.createdAt)}</Text>
            {totalReports > 1 && <Text style={styles.reportDate}>First: {formatDate(item.earliestReport.createdAt)}</Text>}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.logo}>Manage Reports</Text>
          {pendingCount > 0 && (
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingBadgeText}>{pendingCount} pending</Text>
            </View>
          )}
        </View>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.searchContainer}>
        <TextInput style={styles.searchInput} placeholder="Search by type, reason, or status..." value={searchQuery} onChangeText={setSearchQuery} />
      </View>

      <FlatList
        data={reports}
        renderItem={renderReport}
        keyExtractor={(item) => item.key}
        ListEmptyComponent={
          !loading && (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>{searchQuery ? 'No reports found matching your search' : 'No reports available'}</Text>
            </View>
          )
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#1a73e8']} tintColor="#1a73e8" />}
        contentContainerStyle={styles.listContent}
      />

      {/* <View style={styles.countContainer}>
        <Text style={styles.countText}>{reports.length} report{reports.length !== 1 ? 's' : ''}</Text>
        {hasMore && searchQuery.trim() === '' && (
          <TouchableOpacity style={[styles.loadMoreButton, loading && styles.loadMoreButtonDisabled]} onPress={loadMore} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.loadMoreButtonText}>Load More</Text>}
          </TouchableOpacity>
        )}
      </View> */}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1,
    backgroundColor: '#f5f5f5' 
  },
  header: { 
    backgroundColor: '#fff', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0', 
    paddingTop: 40, 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 15, 
    paddingBottom: 12 
  },
  backButton: { 
    padding: 5 
  },
  backIcon: { 
    fontSize: 24, 
    color: '#333' 
  },
  headerCenter: { 
    alignItems: 'center' 
  },
  logo: { 
    fontSize: 20, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  pendingBadge: { 
    backgroundColor: '#ff9800', 
    paddingHorizontal: 8, 
    paddingVertical: 2, 
    borderRadius: 10, 
    marginTop: 2 
  },
  pendingBadgeText: { 
    color: '#fff', 
    fontSize: 10, 
    fontWeight: 'bold' 
  },
  placeholder: { 
    width: 34 
  },
  searchContainer: { 
    backgroundColor: '#fff', 
    padding: 10, 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0' 
  },
  searchInput: { 
    borderWidth: 1, 
    borderColor: '#000', 
    padding: 10, 
    fontSize: 14, 
    backgroundColor: '#fff' 
  },
  listContent: { 
    flexGrow: 1, 
    paddingBottom: 10 
  },
  reportCard: { 
    backgroundColor: '#fff', 
    marginHorizontal: 10, 
    marginVertical: 5, 
    borderWidth: 1, 
    borderColor: '#e0e0e0', 
    flexDirection: 'row' 
  },
  statusIndicator: { 
    width: 4 
  },
  reportContent: { 
    flex: 1, 
    padding: 15 
  },
  reportHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 8 
  },
  reportTypeContainer: { 
    flexDirection: 'row', 
    alignItems: 'center' 
  },
  reportTypeIcon: { 
    fontSize: 18, 
    marginRight: 6 
  },
  reportType: { 
    fontSize: 14, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  reportCountBadge: { 
    backgroundColor: '#1a73e8', 
    paddingHorizontal: 10, 
    paddingVertical: 4, 
    borderRadius: 12 
  },
  reportCountText: { 
    color: '#fff', 
    fontSize: 12, 
    fontWeight: 'bold' 
  },
  statusBreakdown: { 
    flexDirection: 'row', 
    gap: 6, 
    marginBottom: 8, 
    flexWrap: 'wrap' 
  },
  miniStatusBadge: { 
    paddingHorizontal: 6, 
    paddingVertical: 2, 
    borderRadius: 3 
  },
  miniStatusText: { 
    color: '#fff', 
    fontSize: 10, 
    fontWeight: 'bold' 
  },
  reportReason: { 
    fontSize: 14, 
    color: '#333', 
    marginBottom: 8 
  },
  reportMeta: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 15, 
    marginBottom: 10 
  },
  reportDate: { 
    fontSize: 12, 
    color: '#666' 
  },
  emptyContainer: { 
    padding: 40, 
    alignItems: 'center' 
  },
  emptyText: { 
    fontSize: 16, 
    color: '#666', 
    textAlign: 'center' 
  },
  countContainer: {
    
    backgroundColor: '#fff', 
    borderTopWidth: 1, 
    borderTopColor: '#e0e0e0', 
    padding: 15, 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center' 
  },
  countText: { 
    fontSize: 14, 
    color: '#666' 
  },
  loadMoreButton: { 
    backgroundColor: '#1a73e8', 
    paddingHorizontal: 20, 
    paddingVertical: 10, 
    borderRadius: 5, 
    minWidth: 100, 
    alignItems: 'center' 
  },
  loadMoreButtonDisabled: { 
    opacity: 0.6 
  },
  loadMoreButtonText: { 
    color: '#fff', 
    fontSize: 14, 
    fontWeight: 'bold' 
  },
});

export default AdminManageReports;
