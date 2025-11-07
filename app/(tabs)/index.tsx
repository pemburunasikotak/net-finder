import { useNavigation } from "@react-navigation/native";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import * as SQLite from "expo-sqlite";
import React, { useEffect, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface MarkerData {
  id: number;
  nama: string;
  lat: number;
  lon: number;
  tanggal: string;
}

const db = SQLite.openDatabaseSync("lokasi.db");

export default function HomeScreen() {
  const navigation = useNavigation();
  const router = useRouter();
  const [markerCount, setMarkerCount] = useState(0);
  const [recentMarkers, setRecentMarkers] = useState<MarkerData[]>([]);
  const [currentLocation, setCurrentLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  // 🔹 Ambil jumlah marker dan 5 data terbaru
  const loadMarkerSummary = () => {
    try {
      const result = db.getAllSync<MarkerData>(
        "SELECT * FROM lokasi ORDER BY id DESC"
      );
      console.log("Data marker terbaru:", result.length);
      setRecentMarkers(result);
      setMarkerCount(
        result.length > 0
          ? db.getAllSync<MarkerData>("SELECT * FROM lokasi").length
          : 0
      );
    } catch (error) {
      console.error("Gagal memuat data marker:", error);
    }
  };

  // 🔹 Ambil lokasi pengguna
  const loadCurrentLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") return;

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    setCurrentLocation({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
  };

  // 🔹 Load data saat pertama kali
  useEffect(() => {
    loadMarkerSummary();
    loadCurrentLocation();
  }, []);

  const refreshData = () => {
    loadMarkerSummary();
    loadCurrentLocation();
  };

  const cekMarker = (item: MarkerData) => {
    console.log("Cek Marker:", item);
    // navigation.navigate("Maps" as never, { marker: item } as never);
    router.push({
      pathname: "/(tabs)/maps",
      params: {
        id: item.id.toString(),
      },
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>📍 Dashboard Lokasi Jaring</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Jumlah Lokasi Tersimpan:</Text>
        <Text style={styles.cardValue}>{markerCount}</Text>
      </View>

      {currentLocation && (
        <View style={styles.card}>
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Text style={styles.cardTitle}>Lokasi Saat Ini:</Text>
            <TouchableOpacity onPress={refreshData}>
              <Text style={styles.cardTitle}>Refresh</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.cardValueSmall}>
            {currentLocation.latitude.toFixed(5)},{" "}
            {currentLocation.longitude.toFixed(5)}
          </Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>📌 Marker Terbaru:</Text>
        {recentMarkers.length > 0 ? (
          <FlatList
            data={recentMarkers}
            keyExtractor={(item) => item.id.toString()}
            style={{ maxHeight: 200, marginTop: 10 }}
            renderItem={({ item }) => (
              <View style={styles.listItem}>
                <View>
                  <Text style={styles.listText}>{item.nama}</Text>
                  <Text style={styles.listSubText}>{item.tanggal}</Text>
                </View>
                <View>
                  <TouchableOpacity
                    style={styles.cekMarker}
                    onPress={() => cekMarker(item)}
                  >
                    <Text style={styles.cekMarkerText}>Cek Marker</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          />
        ) : (
          <Text style={{ color: "#888" }}>Belum ada data</Text>
        )}
      </View>

      <TouchableOpacity
        style={styles.button}
        onPress={() => navigation.navigate("maps" as never)}
      >
        <Text style={styles.buttonText}>🌍 Buka Peta Offline</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9fafb",
    padding: 20,
    marginTop: 50,
  },
  header: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 20,
    color: "#111827",
    textAlign: "center",
  },
  card: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 5,
  },
  cardValue: {
    fontSize: 36,
    fontWeight: "bold",
    color: "#2563eb",
  },
  cardValueSmall: {
    fontSize: 16,
    color: "#2563eb",
    fontWeight: "600",
  },
  listItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingVertical: 4,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  listText: {
    fontSize: 14,
    fontWeight: "600",
  },
  listSubText: {
    fontSize: 12,
    color: "#6b7280",
  },
  button: {
    backgroundColor: "#2563eb",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
  },
  buttonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 16,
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
