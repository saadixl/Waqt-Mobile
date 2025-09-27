import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  ActivityIndicator,
  ScrollView,
  Modal,
  Pressable,
  FlatList,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChevronDown, MapPin } from 'lucide-react-native'; // nice icon

const supportedLocations = [
  { city: 'Singapore', country: 'Singapore' },
  { city: 'Dhaka', country: 'Bangladesh' },
  { city: 'Makkah', country: 'SaudiArabia' },
  { city: 'London', country: 'UK' },
  { city: 'NY', country: 'USA' },
];

// Helper function to convert 24-hour time to 12-hour AM/PM
const formatTime = (time24) => {
  const [hourStr, minute] = time24.split(':');
  let hour = parseInt(hourStr, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12;
  if (hour === 0) hour = 12;
  return `${hour}:${minute} ${ampm}`;
};

const timeToMinutes = (timeStr) => {
  const [time, modifier] = timeStr.split(' ');
  let [hours, minutes] = time.split(':').map(Number);
  if (modifier === 'PM' && hours !== 12) hours += 12;
  if (modifier === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
};

export default function App() {
  const [prayerTimes, setPrayerTimes] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedLocation, setSelectedLocation] = useState(supportedLocations[0]); // Default Singapore
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    const loadSavedLocation = async () => {
      try {
        const saved = await AsyncStorage.getItem('selectedLocation');
        if (saved) {
          setSelectedLocation(JSON.parse(saved));
        }
      } catch (err) {
        console.error('Error loading saved location', err);
      }
    };
    loadSavedLocation();
  }, []);

  useEffect(() => {
    const fetchPrayerTimes = async () => {
      if (!selectedLocation) return;
      setLoading(true);
      setPrayerTimes(null);
      setError(null);
      try {
        const date = new Date();
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        const url = `https://api.aladhan.com/v1/timingsByCity/${day}-${month}-${year}?city=${selectedLocation.city}&country=${selectedLocation.country}`;
        const res = await fetch(url);
        const json = await res.json();

        if (json.code === 200) {
          const { Fajr, Sunrise, Dhuhr, Asr, Sunset, Maghrib, Isha } = json.data.timings;
          setPrayerTimes([
            { title: 'Fajr', value: formatTime(Fajr) },
            { title: 'Sunrise', value: formatTime(Sunrise) },
            { title: 'Dhuhr', value: formatTime(Dhuhr) },
            { title: 'Asr', value: formatTime(Asr) },
            { title: 'Sunset', value: formatTime(Sunset) },
            { title: 'Maghrib', value: formatTime(Maghrib) },
            { title: 'Isha', value: formatTime(Isha) },
          ]);
        } else {
          setError('Failed to fetch prayer times.');
        }
      } catch (err) {
        console.error(err);
        setError('Error fetching prayer times.');
      } finally {
        setLoading(false);
      }
    };

    AsyncStorage.setItem('selectedLocation', JSON.stringify(selectedLocation)).catch((err) =>
      console.error('Error saving location', err)
    );

    fetchPrayerTimes();
  }, [selectedLocation]);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header with custom dropdown */}
      <View style={styles.header}>
        <Text style={styles.headerText}>Waqt</Text>
        <Pressable style={styles.dropdownButton} onPress={() => setModalVisible(true)}>
          <MapPin color="#fff" size={16} />
          <Text style={styles.dropdownText}>{selectedLocation.city}</Text>
          <ChevronDown color="#fff" size={16} />
        </Pressable>
      </View>

      {/* Location Selector Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Location</Text>
            <FlatList
              data={supportedLocations}
              keyExtractor={(item) => item.city}
              renderItem={({ item }) => (
                <Pressable
                  style={[
                    styles.modalItem,
                    item.city === selectedLocation.city && styles.modalItemSelected,
                  ]}
                  onPress={() => {
                    setSelectedLocation(item);
                    setModalVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.modalItemText,
                      item.city === selectedLocation.city && styles.modalItemTextSelected,
                    ]}
                  >
                    {item.city}, {item.country}
                  </Text>
                </Pressable>
              )}
            />
            <Pressable style={styles.modalCloseButton} onPress={() => setModalVisible(false)}>
              <Text style={styles.modalCloseText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Prayer Times */}
      <ScrollView>
        {loading && <ActivityIndicator size="large" color="#fff" style={{ marginTop: 20 }} />}
        {error && <Text style={styles.error}>{error}</Text>}
        {prayerTimes &&
          prayerTimes.map((item, index) => {
            const now = new Date();
            const nowMinutes = now.getHours() * 60 + now.getMinutes();
            const itemMinutes = timeToMinutes(item.value);

            // Check if this is the next upcoming prayer
            const isNext = itemMinutes > nowMinutes && !prayerTimes.some(
              (i, idx) => idx < index && timeToMinutes(i.value) > nowMinutes
            );

            return (
              <View
                key={index}
                style={[
                  styles.row,
                  isNext && { backgroundColor: '#0d7666' }, // Highlight color
                ]}
              >
                <Text style={[styles.title, isNext && { color: '#fff' }]}>{item.title}</Text>
                <Text style={[styles.value, isNext && { color: '#fff', fontWeight: '700' }]}>{item.value}</Text>
              </View>
            );
          })}
      </ScrollView>

      <StatusBar style="light" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderBottomColor: '#333',
    borderBottomWidth: 1,
    backgroundColor: '#111',
  },
  headerText: { color: '#fff', fontSize: 20, fontWeight: '700' },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#222',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  dropdownText: { color: '#fff', fontSize: 16 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    padding: 20,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '60%',
  },
  modalTitle: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 12 },
  modalItem: { paddingHorizontal: 12, paddingVertical: 12, borderBottomColor: '#333', borderBottomWidth: 1 },
  modalItemSelected: { backgroundColor: '#333' },
  modalItemText: { color: '#ccc', fontSize: 16 },
  modalItemTextSelected: { color: '#fff', fontWeight: '700' },
  modalCloseButton: {
    marginTop: 10,
    backgroundColor: '#444',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCloseText: { color: '#fff', fontSize: 16 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 30,
    paddingHorizontal: 20,
    borderBottomColor: '#333',
    borderBottomWidth: 1,
  },
  title: { color: '#fff', fontSize: 18, fontWeight: '600' },
  value: { color: '#aaa', fontSize: 18 },
  error: { color: 'red', textAlign: 'center', marginTop: 20 },
});
