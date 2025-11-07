import * as Location from "expo-location";
import { useLocalSearchParams } from "expo-router";
import * as SQLite from "expo-sqlite";

import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, {
  MapPressEvent,
  Marker,
  Polyline,
  UrlTile,
} from "react-native-maps";

// Struktur data peta
interface Region {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

interface MarkerData {
  id: number;
  nama: string;
  lat: number;
  lon: number;
  tanggal: string;
}

// 🔹 Buka database SQLite sinkron (NEW API)
const db = SQLite.openDatabaseSync("lokasi.db");

// 🔹 Buat tabel jika belum ada menggunakan db.execSync()
try {
  db.execSync(
    `CREATE TABLE IF NOT EXISTS lokasi (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nama TEXT,
        lat REAL,
        lon REAL,
        tanggal TEXT
    );`
  );
} catch (error) {
  console.error("Gagal membuat tabel:", error);
}

export default function OfflineMap() {
  const params = useLocalSearchParams();
  const [region, setRegion] = useState<Region | null>(null);
  const [markers, setMarkers] = useState<MarkerData[]>([]);
  const [markerName, setMarkerName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [cekMarkerLine, setCekMarkerLine] = useState<MarkerData[]>([]);

  // State untuk menyimpan lokasi saat ini agar bisa ditampilkan sebagai marker
  const [currentLocation, setCurrentLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  // 🔹 Muat marker dari DB menggunakan db.getAllSync()
  const loadMarkers = () => {
    console.log("SNCY Ulang");
    setIsLoading(true);
    try {
      const result = db.getAllSync<MarkerData>(
        "SELECT * FROM lokasi ORDER BY id DESC"
      );
      setMarkers(result);
    } catch (error) {
      console.error("Gagal load marker:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // 🔹 Hapus marker dari DB
  const deleteMarker = (id: number, nama: string) => {
    Alert.alert(
      "Konfirmasi Hapus",
      `Anda yakin ingin menghapus marker: ${nama}?`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: () => {
            try {
              // Menggunakan db.runSync untuk DELETE (NEW API)
              db.runSync("DELETE FROM lokasi WHERE id = ?", [id]);
              Alert.alert("Dihapus", `Marker ${nama} telah dihapus.`);
              loadMarkers(); // Muat ulang daftar marker
              if (id === cekMarkerLine[0]?.id) {
                setCekMarkerLine([]);
              }
            } catch (error) {
              console.error("Gagal menghapus marker:", error);
              Alert.alert("Error", "Gagal menghapus marker.");
            }
          },
        },
      ]
    );
  };

  const cekMarker = (item: MarkerData) => {
    console.log("Cek Marker:", item);
    setCekMarkerLine([item]);
  };
  

  useEffect(() => {
    let locationSubscription: any = null;

    (async () => {
      // Minta izin lokasi
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Izin lokasi ditolak");
        return;
      }

      // Ambil posisi awal
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      });

      const { latitude, longitude } = position.coords;
      setCurrentLocation({ latitude, longitude });

      setRegion({
        latitude,
        longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });

      // Muat marker dari database
      loadMarkers();

      // 🔄 Pantau lokasi secara real-time
      locationSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Highest,
          timeInterval: 3000, // update setiap 3 detik
          distanceInterval: 2, // atau setiap berpindah 2 meter
        },
        (loc) => {
          const { latitude, longitude } = loc.coords;
          setCurrentLocation({ latitude, longitude });

          // Update region peta supaya mengikuti posisi
          setRegion((prev) => prev ? {
            latitude,
            longitude,
            latitudeDelta: prev.latitudeDelta,
            longitudeDelta: prev.longitudeDelta
          } : null);
        }
      );
    })();

    // Jika ada params.id, tetap jalankan logika cek marker seperti sebelumnya
    if (params?.id) {
      const markerToCek = db.getAllSync<MarkerData>("SELECT * FROM lokasi WHERE id = ?", [
        Number(params.id),
      ]);
      if (markerToCek.length > 0) {
        setCekMarkerLine(markerToCek);
      }
    }

    // Bersihkan listener saat komponen ditutup
    return () => {
      if (locationSubscription) {
        locationSubscription.remove();
      }
    };
  }, []);

  // 🔹 Tambah marker baru di peta
  const handleAddMarker = (e: MapPressEvent) => {
    if (!markerName.trim()) {
      Alert.alert("Masukkan keterangan marker!");
      return;
    }

    const { latitude, longitude } = e.nativeEvent.coordinate;
    const tanggal = new Date().toLocaleString();

    try {
      db.runSync(
        "INSERT INTO lokasi (nama, lat, lon, tanggal) VALUES (?, ?, ?, ?)",
        [markerName, latitude, longitude, tanggal]
      );

      Alert.alert("Tersimpan", `Lokasi ${markerName} disimpan`);
      setMarkerName(""); // reset input
      loadMarkers();
    } catch (error) {
      console.error("Gagal menambahkan marker:", error);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
    >
      <View style={styles.container}>
        {region ? (
          <MapView
            style={styles.map}
            initialRegion={region}
            onPress={handleAddMarker}
            zoomEnabled={true}
            scrollEnabled={true}
            pitchEnabled={true}
          >
            <UrlTile
              urlTemplate="file:///storage/emulated/0/Android/data/com.netfinder/files/maps/{z}/{x}/{y}.png"
              maximumZ={19}
            />

            {markers.map((m) => (
              <Marker
                key={m.id}
                coordinate={{ latitude: m.lat, longitude: m.lon }}
                title={m.nama}
                description={m.tanggal}
                pinColor="blue"
              />
            ))}

            {currentLocation && (
              <Marker
                coordinate={currentLocation}
                title="Lokasi Saya"
                pinColor="red"
              />
            )}

            {currentLocation &&
              cekMarkerLine &&
              cekMarkerLine.map((m) => (
                <Polyline
                  key={`line-${m.id}`}
                  coordinates={[
                    {
                      latitude: currentLocation.latitude,
                      longitude: currentLocation.longitude,
                    },
                    { latitude: m.lat, longitude: m.lon },
                  ]}
                  strokeColor="rgba(0, 122, 255, 0.8)"
                  strokeWidth={2}
                />
              ))}
          </MapView>
        ) : (
          <View style={styles.loading}>
            <Text>📍 Mengambil lokasi...</Text>
          </View>
        )}
        <View style={styles.footer}>
          <TextInput
            style={styles.input}
            placeholder="Masukkan keterangan marker"
            value={markerName}
            onChangeText={setMarkerName}
          />
          <Button
            title={isLoading ? "Loading" : "🔄 Muat Ulang Marker"}
            onPress={loadMarkers}
          />

          <Text style={{ marginTop: 10, fontWeight: "bold" }}>
            Daftar Marker:
          </Text>
          <FlatList
            data={markers}
            keyExtractor={(item) => item.id.toString()}
            scrollEnabled={true}
            nestedScrollEnabled={true}
            renderItem={({ item }) => (
              <View style={styles.listItem}>
                <Text style={styles.listItemText}>
                  📌 {item.nama} ({item.lat.toFixed(5)}, {item.lon.toFixed(5)})
                </Text>
                <TouchableOpacity
                  style={styles.cekMarker}
                  onPress={() => cekMarker(item)}
                >
                  <Text style={styles.cekMarkerText}>Cek Marker</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => deleteMarker(item.id, item.nama)}
                >
                  <Text style={styles.deleteButtonText}>Hapus</Text>
                </TouchableOpacity>
              </View>
            )}
            style={{ maxHeight: 100, marginTop: 5 }}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  loading: { flex: 1, justifyContent: "center", alignItems: "center" },
  footer: {
    padding: 10,
    paddingBottom: 0,
    backgroundColor: "white",
    borderTopWidth: 1,
    borderColor: "#ddd",
  },
  input: {
    borderWidth: 1,
    borderColor: "#aaa",
    padding: 5,
    marginBottom: 5,
    borderRadius: 5,
  },
  // Style baru untuk list itemika
  listItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  listItemText: {
    flex: 1,
    fontSize: 12,
  },
  deleteButton: {
    backgroundColor: "red",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
    marginLeft: 10,
  },
  deleteButtonText: {
    color: "white",
    fontSize: 12,
    fontWeight: "bold",
  },
  cekMarkerText: {
    color: "white",
    fontSize: 12,
    fontWeight: "bold",
  },
  cekMarker: {
    backgroundColor: "blue",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
    marginLeft: 10,
  },
});
