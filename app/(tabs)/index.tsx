import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import * as Battery from "expo-battery";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import * as SQLite from "expo-sqlite";
import React, { useEffect, useState } from "react";
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// ─── Types ────────────────────────────────────────────────────────────────────
interface MarkerData {
  id: number;
  nama: string;
  lat: number;
  lon: number;
  tanggal: string;
}

interface SesiLog {
  id: number;
  waktu_mulai: string;
  durasi_detik: number;
  interval_ms: number;
  mode_akurasi: string;
  baterai_awal: number;
  baterai_akhir: number;
  akurasi_rata: number;
  jumlah_sampel: number;
}

// ─── Constants ─────────────────────────────────────────────────────────────────
const GPS_INTERVAL_KEY = "gps_interval_ms";
const db = SQLite.openDatabaseSync("lokasi.db");

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getBatteryColor(level: number): string {
  if (level > 0.5) return "#16a34a";
  if (level > 0.2) return "#ca8a04";
  return "#dc2626";
}

function getAccuracyLabel(accuracy: Location.Accuracy | null): string {
  switch (accuracy) {
    case Location.Accuracy.Lowest: return "Sangat Rendah";
    case Location.Accuracy.Low: return "Rendah";
    case Location.Accuracy.Balanced: return "Seimbang";
    case Location.Accuracy.High: return "Tinggi";
    case Location.Accuracy.Highest: return "Tertinggi";
    case Location.Accuracy.BestForNavigation: return "Navigasi";
    default: return "Tidak diketahui";
  }
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const navigation = useNavigation();
  const router = useRouter();

  // Markers
  const [markerCount, setMarkerCount] = useState(0);
  const [recentMarkers, setRecentMarkers] = useState<MarkerData[]>([]);

  // Location
  const [currentLocation, setCurrentLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [gpsAccuracyM, setGpsAccuracyM] = useState<number | null>(null);
  const [gpsAccuracyMode, setGpsAccuracyMode] =
    useState<Location.Accuracy | null>(null);

  // Battery
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);

  // GPS Interval
  const [gpsInterval, setGpsInterval] = useState<number>(3000);

  // Last session
  const [lastSession, setLastSession] = useState<SesiLog | null>(null);
  const [drainRate, setDrainRate] = useState<number | null>(null); // %/hour

  // ── Load all data ────────────────────────────────────────────────────────────
  const loadMarkerSummary = () => {
    try {
      const result = db.getAllSync<MarkerData>(
        "SELECT * FROM lokasi ORDER BY id DESC"
      );
      setRecentMarkers(result);
      setMarkerCount(result.length);
    } catch (error) {
      console.error("Gagal memuat data marker:", error);
    }
  };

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
    setGpsAccuracyM(position.coords.accuracy ?? null);
    setGpsAccuracyMode(Location.Accuracy.High);
  };

  const loadBatteryInfo = async () => {
    try {
      const level = await Battery.getBatteryLevelAsync();
      setBatteryLevel(level);
    } catch (e) {
      console.error("Gagal membaca baterai:", e);
    }
  };

  const loadGpsInterval = async () => {
    try {
      const saved = await AsyncStorage.getItem(GPS_INTERVAL_KEY);
      if (saved) setGpsInterval(parseInt(saved));
    } catch (e) { }
  };

  const loadLastSession = () => {
    try {
      const rows = db.getAllSync<SesiLog>(
        "SELECT * FROM sesi_log ORDER BY id DESC LIMIT 1"
      );
      if (rows.length > 0) {
        const s = rows[0];
        setLastSession(s);
        // Drain rate: (baterai_awal - baterai_akhir) / durasi_jam
        if (s.durasi_detik > 0) {
          const durationHours = s.durasi_detik / 3600;
          const drain = ((s.baterai_awal - s.baterai_akhir) * 100) / durationHours;
          setDrainRate(parseFloat(drain.toFixed(1)));
        }
      }
    } catch (e) {
      console.error("Gagal load sesi:", e);
    }
  };

  const refreshData = () => {
    loadMarkerSummary();
    loadCurrentLocation();
    loadBatteryInfo();
    loadGpsInterval();
    loadLastSession();
  };

  useEffect(() => {
    refreshData();
    const batterySub = Battery.addBatteryLevelListener(({ batteryLevel: lvl }) => {
      setBatteryLevel(lvl);
    });
    return () => batterySub.remove();
  }, []);

  const cekMarker = (item: MarkerData) => {
    router.push({ pathname: "/(tabs)/maps", params: { id: item.id.toString() } });
  };

  const batteryPercent =
    batteryLevel !== null ? Math.round(batteryLevel * 100) : null;

  // ─── Render ───────────────────────────────────────────────────────────────────
  return (
    <ScrollView
      style={styles.scrollContainer}
      contentContainerStyle={styles.container}
    >
      <Text style={styles.header}>📍 Dashboard Lokasi Jaring</Text>

      {/* Jumlah Marker */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Jumlah Lokasi Tersimpan</Text>
        <Text style={styles.cardValue}>{markerCount}</Text>
      </View>

      {/* Lokasi Saat Ini */}
      {currentLocation && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>📍 Lokasi Saat Ini</Text>
            <TouchableOpacity onPress={refreshData}>
              <Text style={{ color: "#2563eb", fontWeight: "600", fontSize: 14 }}>
                🔄 Refresh
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.cardValueSmall}>
            {currentLocation.latitude.toFixed(6)},{" "}
            {currentLocation.longitude.toFixed(6)}
          </Text>
        </View>
      )}

      {/* 🔋 Level Baterai */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🔋 Level Baterai</Text>
        {batteryPercent !== null ? (
          <View style={styles.batteryRow}>
            <View style={styles.batteryBarBg}>
              <View
                style={[
                  styles.batteryBarFill,
                  {
                    width: `${batteryPercent}%` as any,
                    backgroundColor: getBatteryColor(batteryLevel ?? 0),
                  },
                ]}
              />
            </View>
            <Text
              style={[
                styles.batteryText,
                { color: getBatteryColor(batteryLevel ?? 0) },
              ]}
            >
              {batteryPercent}%
            </Text>
          </View>
        ) : (
          <Text style={styles.cardValueSmall}>Memuat...</Text>
        )}
        {drainRate !== null && (
          <Text style={styles.subInfo}>
            📉 Drain rate sesi terakhir:{" "}
            <Text style={{ fontWeight: "bold", color: "#dc2626" }}>
              {drainRate}%/jam
            </Text>
          </Text>
        )}
      </View>

      {/* 📡 Status Akurasi GPS */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📡 Status Akurasi GPS</Text>
        <View style={styles.rowInfo}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: gpsAccuracyM !== null ? "#16a34a" : "#9ca3af" },
            ]}
          />
          <Text style={styles.cardValueSmall}>
            {getAccuracyLabel(gpsAccuracyMode)}
          </Text>
        </View>
        {gpsAccuracyM !== null && (
          <Text style={styles.subInfo}>
            Presisi:{" "}
            <Text style={{ fontWeight: "bold", color: "#2563eb" }}>
              ±{gpsAccuracyM.toFixed(1)} meter
            </Text>
          </Text>
        )}
      </View>

      {/* ⏱️ Interval Sampling GPS */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>⏱️ Interval Sampling GPS</Text>
        <Text style={styles.cardValue2}>{gpsInterval / 1000} detik</Text>
        <Text style={styles.subInfo}>Ubah di halaman Peta</Text>
      </View>

      {/* 📊 Ringkasan Sesi Terakhir */}
      {lastSession && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📊 Sesi Terakhir</Text>
          <View style={styles.statGrid}>
            <StatBox
              label="Durasi"
              value={formatDuration(lastSession.durasi_detik)}
            />
            <StatBox label="Interval" value={`${lastSession.interval_ms / 1000}s`} />
            <StatBox label="Mode GPS" value={lastSession.mode_akurasi} />
            <StatBox
              label="Baterai Awal"
              value={`${Math.round(lastSession.baterai_awal * 100)}%`}
            />
            <StatBox
              label="Baterai Akhir"
              value={`${Math.round(lastSession.baterai_akhir * 100)}%`}
            />
            <StatBox
              label="Akurasi Rata2"
              value={`${lastSession.akurasi_rata.toFixed(1)}m`}
            />
            <StatBox label="Sampel" value={`${lastSession.jumlah_sampel}`} />
          </View>
        </View>
      )}

      {/* 📌 Marker Terbaru */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📌 Marker Terbaru</Text>
        {recentMarkers.length > 0 ? (
          <FlatList
            data={recentMarkers}
            keyExtractor={(item) => item.id.toString()}
            style={{ maxHeight: 200, marginTop: 8 }}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <View style={styles.listItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listText}>{item.nama}</Text>
                  <Text style={styles.listSubText}>{item.tanggal}</Text>
                </View>
                <TouchableOpacity
                  style={styles.cekMarker}
                  onPress={() => cekMarker(item)}
                >
                  <Text style={styles.cekMarkerText}>Cek</Text>
                </TouchableOpacity>
              </View>
            )}
          />
        ) : (
          <Text style={{ color: "#888", marginTop: 6 }}>Belum ada data</Text>
        )}
      </View>

      <TouchableOpacity
        style={styles.button}
        onPress={() => navigation.navigate("maps" as never)}
      >
        <Text style={styles.buttonText}>🌍 Buka Peta Offline</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ─── StatBox Sub-component ─────────────────────────────────────────────────────
function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <View style={statStyles.box}>
      <Text style={statStyles.label}>{label}</Text>
      <Text style={statStyles.value}>{value}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  box: {
    width: "48%",
    backgroundColor: "#f0f9ff",
    borderRadius: 8,
    padding: 8,
    marginBottom: 6,
  },
  label: { fontSize: 11, color: "#6b7280", marginBottom: 2 },
  value: { fontSize: 14, fontWeight: "bold", color: "#1e40af" },
});

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  scrollContainer: { flex: 1, backgroundColor: "#f9fafb" },
  container: { padding: 20, paddingTop: 50, paddingBottom: 30 },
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
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 6,
  },
  cardValue: { fontSize: 36, fontWeight: "bold", color: "#2563eb" },
  cardValue2: { fontSize: 28, fontWeight: "bold", color: "#2563eb" },
  cardValueSmall: { fontSize: 16, color: "#2563eb", fontWeight: "600" },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  rowInfo: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  statusDot: { width: 12, height: 12, borderRadius: 6 },
  subInfo: { fontSize: 12, color: "#6b7280", marginTop: 4 },
  // Battery
  batteryRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  batteryBarBg: {
    flex: 1,
    height: 18,
    backgroundColor: "#e5e7eb",
    borderRadius: 9,
    overflow: "hidden",
  },
  batteryBarFill: { height: "100%", borderRadius: 9 },
  batteryText: { fontSize: 16, fontWeight: "bold", minWidth: 45, textAlign: "right" },
  // Stat grid
  statGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 6,
  },
  // Marker list
  listItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingVertical: 5,
    flexDirection: "row",
    alignItems: "center",
  },
  listText: { fontSize: 14, fontWeight: "600" },
  listSubText: { fontSize: 11, color: "#6b7280" },
  button: {
    backgroundColor: "#2563eb",
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 5,
  },
  buttonText: { color: "white", fontWeight: "600", fontSize: 16 },
  cekMarkerText: { color: "white", fontSize: 12, fontWeight: "bold" },
  cekMarker: {
    backgroundColor: "#2563eb",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 5,
    marginLeft: 8,
  },
});
