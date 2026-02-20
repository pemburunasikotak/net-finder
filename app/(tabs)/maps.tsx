import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Battery from "expo-battery";
import * as Location from "expo-location";
import { useLocalSearchParams } from "expo-router";
import * as SQLite from "expo-sqlite";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, {
  Circle,
  MapPressEvent,
  Marker,
  Polyline,
  UrlTile,
} from "react-native-maps";

// ─── Types ────────────────────────────────────────────────────────────────────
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

// ─── Constants ────────────────────────────────────────────────────────────────
const GPS_INTERVAL_KEY = "gps_interval_ms";

const INTERVAL_OPTIONS = [
  { label: "1 dtk", value: 1000 },
  { label: "3 dtk", value: 3000 },
  { label: "5 dtk", value: 5000 },
  { label: "10 dtk", value: 10000 },
];

const ACCURACY_OPTIONS: {
  label: string;
  value: Location.Accuracy;
}[] = [
    { label: "Tertinggi", value: Location.Accuracy.Highest },
    { label: "Tinggi", value: Location.Accuracy.High },
    { label: "Seimbang", value: Location.Accuracy.Balanced },
    { label: "Rendah", value: Location.Accuracy.Low },
  ];

// ─── Database ─────────────────────────────────────────────────────────────────
const db = SQLite.openDatabaseSync("lokasi.db");

try {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS lokasi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT, lat REAL, lon REAL, tanggal TEXT
    );
    CREATE TABLE IF NOT EXISTS sesi_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      waktu_mulai TEXT,
      waktu_selesai TEXT,
      durasi_detik INTEGER,
      interval_ms INTEGER,
      mode_akurasi TEXT,
      baterai_awal REAL,
      baterai_akhir REAL,
      akurasi_rata REAL,
      akurasi_min REAL,
      akurasi_max REAL,
      jumlah_sampel INTEGER
    );
  `);
} catch (error) {
  console.error("Gagal membuat tabel:", error);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function OfflineMap() {
  const params = useLocalSearchParams();

  // Map & markers
  const [region, setRegion] = useState<Region | null>(null);
  const [markers, setMarkers] = useState<MarkerData[]>([]);
  const [markerName, setMarkerName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [cekMarkerLine, setCekMarkerLine] = useState<MarkerData[]>([]);
  const [currentLocation, setCurrentLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [gpsAccuracyM, setGpsAccuracyM] = useState<number | null>(null);

  // GPS settings
  const [gpsInterval, setGpsInterval] = useState(3000);
  const [accuracyMode, setAccuracyMode] = useState<Location.Accuracy>(
    Location.Accuracy.Highest
  );

  // Track polyline
  const [trackPath, setTrackPath] = useState<
    { latitude: number; longitude: number }[]
  >([]);

  // Experiment session
  const [isRunning, setIsRunning] = useState(false);
  const [sessionDuration, setSessionDuration] = useState(0);
  const [sessionStartTime, setSessionStartTime] = useState<Date | null>(null);
  const [batteryAtStart, setBatteryAtStart] = useState<number | null>(null);
  const accuracySamplesRef = useRef<number[]>([]);

  // Refs
  const locationSubscriptionRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Load markers ────────────────────────────────────────────────────────────
  const loadMarkers = () => {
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

  const deleteMarker = (id: number, nama: string) => {
    Alert.alert("Konfirmasi Hapus", `Hapus marker: ${nama}?`, [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: () => {
          try {
            db.runSync("DELETE FROM lokasi WHERE id = ?", [id]);
            loadMarkers();
            if (id === cekMarkerLine[0]?.id) setCekMarkerLine([]);
          } catch (error) {
            Alert.alert("Error", "Gagal menghapus marker.");
          }
        },
      },
    ]);
  };

  const cekMarker = (item: MarkerData) => setCekMarkerLine([item]);

  // ── GPS Tracking ────────────────────────────────────────────────────────────
  const startLocationTracking = useCallback(
    async (intervalMs: number, mode: Location.Accuracy) => {
      if (locationSubscriptionRef.current) {
        locationSubscriptionRef.current.remove();
        locationSubscriptionRef.current = null;
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Izin lokasi ditolak");
        return;
      }
      const sub = await Location.watchPositionAsync(
        { accuracy: mode, timeInterval: intervalMs, distanceInterval: 1 },
        (loc) => {
          const { latitude, longitude, accuracy } = loc.coords;
          setCurrentLocation({ latitude, longitude });
          setGpsAccuracyM(accuracy ?? null);

          if (accuracy !== null && accuracy !== undefined) {
            accuracySamplesRef.current.push(accuracy);
          }

          setTrackPath((prev) => [...prev, { latitude, longitude }]);
          setRegion((prev) =>
            prev
              ? { ...prev, latitude, longitude }
              : {
                latitude,
                longitude,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01,
              }
          );
        }
      );
      locationSubscriptionRef.current = sub;
    },
    []
  );

  // ── Change Interval ─────────────────────────────────────────────────────────
  const handleChangeInterval = async (intervalMs: number) => {
    setGpsInterval(intervalMs);
    await AsyncStorage.setItem(GPS_INTERVAL_KEY, intervalMs.toString());
    startLocationTracking(intervalMs, accuracyMode);
  };

  // ── Change Accuracy Mode ─────────────────────────────────────────────────────
  const handleChangeAccuracy = (mode: Location.Accuracy) => {
    setAccuracyMode(mode);
    startLocationTracking(gpsInterval, mode);
  };

  // ── Experiment: Start ────────────────────────────────────────────────────────
  const handleStartExperiment = async () => {
    const battLevel = await Battery.getBatteryLevelAsync();
    setBatteryAtStart(battLevel);
    setSessionStartTime(new Date());
    setSessionDuration(0);
    setTrackPath([]);
    accuracySamplesRef.current = [];

    timerRef.current = setInterval(() => {
      setSessionDuration((prev) => prev + 1);
    }, 1000);

    startLocationTracking(gpsInterval, accuracyMode);
    setIsRunning(true);
  };

  // ── Experiment: Stop ─────────────────────────────────────────────────────────
  const handleStopExperiment = async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (locationSubscriptionRef.current) {
      locationSubscriptionRef.current.remove();
      locationSubscriptionRef.current = null;
    }

    const battEnd = await Battery.getBatteryLevelAsync();
    const samples = accuracySamplesRef.current;
    const avgAcc =
      samples.length > 0
        ? samples.reduce((a, b) => a + b, 0) / samples.length
        : 0;
    const minAcc = samples.length > 0 ? Math.min(...samples) : 0;
    const maxAcc = samples.length > 0 ? Math.max(...samples) : 0;
    const waktuSelesai = new Date().toLocaleString();
    const modeLabel =
      ACCURACY_OPTIONS.find((o) => o.value === accuracyMode)?.label ?? "-";

    try {
      db.runSync(
        `INSERT INTO sesi_log
          (waktu_mulai, waktu_selesai, durasi_detik, interval_ms, mode_akurasi,
           baterai_awal, baterai_akhir, akurasi_rata, akurasi_min, akurasi_max, jumlah_sampel)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sessionStartTime?.toLocaleString() ?? "",
          waktuSelesai,
          sessionDuration,
          gpsInterval,
          modeLabel,
          batteryAtStart ?? 0,
          battEnd,
          parseFloat(avgAcc.toFixed(2)),
          parseFloat(minAcc.toFixed(2)),
          parseFloat(maxAcc.toFixed(2)),
          samples.length,
        ]
      );
      Alert.alert(
        "✅ Sesi Selesai",
        `Durasi: ${formatDuration(sessionDuration)}\nBaterai: ${Math.round((batteryAtStart ?? 0) * 100)}% → ${Math.round(battEnd * 100)}%\nAkurasi rata2: ${avgAcc.toFixed(1)} m\nSampel: ${samples.length}`
      );
    } catch (e) {
      console.error("Gagal simpan sesi:", e);
    }

    setIsRunning(false);
  };

  // ── Init ─────────────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(GPS_INTERVAL_KEY);
      const savedInterval = saved ? parseInt(saved) : 3000;
      setGpsInterval(savedInterval);

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Izin lokasi ditolak");
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      });
      const { latitude, longitude, accuracy } = position.coords;
      setCurrentLocation({ latitude, longitude });
      setGpsAccuracyM(accuracy ?? null);
      setRegion({
        latitude,
        longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });

      loadMarkers();
      await startLocationTracking(savedInterval, Location.Accuracy.Highest);
    })();

    if (params?.id) {
      const markerToCek = db.getAllSync<MarkerData>(
        "SELECT * FROM lokasi WHERE id = ?",
        [Number(params.id)]
      );
      if (markerToCek.length > 0) setCekMarkerLine(markerToCek);
    }

    return () => {
      if (locationSubscriptionRef.current)
        locationSubscriptionRef.current.remove();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // ── Add Marker ───────────────────────────────────────────────────────────────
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
      setMarkerName("");
      loadMarkers();
    } catch (error) {
      console.error("Gagal menambahkan marker:", error);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.container}>
        {/* MAP */}
        {region ? (
          <MapView
            style={styles.map}
            initialRegion={region}
            onPress={handleAddMarker}
            zoomEnabled
            scrollEnabled
            pitchEnabled
          >
            <UrlTile
              urlTemplate="file:///storage/emulated/0/Android/data/com.netfinder/files/maps/{z}/{x}/{y}.png"
              maximumZ={19}
            />

            {/* Saved markers */}
            {markers.map((m) => (
              <Marker
                key={m.id}
                coordinate={{ latitude: m.lat, longitude: m.lon }}
                title={m.nama}
                description={m.tanggal}
                pinColor="blue"
              />
            ))}

            {/* Current location + accuracy circle */}
            {currentLocation && (
              <>
                <Marker
                  coordinate={currentLocation}
                  title="Lokasi Saya"
                  pinColor="red"
                />
                {gpsAccuracyM !== null && (
                  <Circle
                    center={currentLocation}
                    radius={gpsAccuracyM}
                    strokeColor="rgba(37,99,235,0.6)"
                    fillColor="rgba(37,99,235,0.12)"
                    strokeWidth={1.5}
                  />
                )}
              </>
            )}

            {/* Track Polyline */}
            {trackPath.length > 1 && (
              <Polyline
                coordinates={trackPath}
                strokeColor="#f97316"
                strokeWidth={2.5}
              />
            )}

            {/* Garis ke marker yang dicek */}
            {currentLocation &&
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

        {/* FOOTER */}
        <ScrollView style={styles.footer} nestedScrollEnabled>
          {/* ── Experiment Control ── */}
          <View style={styles.section}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>🧪 Eksperimen</Text>
              {isRunning && (
                <Text style={styles.timerText}>
                  ⏱ {formatDuration(sessionDuration)}
                </Text>
              )}
            </View>

            {/* Accuracy info row */}
            <View style={styles.rowBetween}>
              <Text style={styles.infoSmall}>
                📡 Akurasi:{" "}
                <Text style={{ color: "#2563eb", fontWeight: "bold" }}>
                  {gpsAccuracyM !== null ? `${gpsAccuracyM.toFixed(1)} m` : "-"}
                </Text>
              </Text>
              <Text style={styles.infoSmall}>
                Sampel:{" "}
                <Text style={{ fontWeight: "bold" }}>
                  {accuracySamplesRef.current.length}
                </Text>
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.expBtn,
                isRunning ? styles.expBtnStop : styles.expBtnStart,
              ]}
              onPress={isRunning ? handleStopExperiment : handleStartExperiment}
            >
              <Text style={styles.expBtnText}>
                {isRunning ? "⏹ Stop Eksperimen" : "▶ Mulai Eksperimen"}
              </Text>
            </TouchableOpacity>
          </View>

          {/* ── Mode Akurasi GPS ── */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📶 Mode Akurasi GPS</Text>
            <View style={styles.btnRow}>
              {ACCURACY_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.optBtn,
                    accuracyMode === opt.value && styles.optBtnActive,
                  ]}
                  onPress={() => handleChangeAccuracy(opt.value)}
                >
                  <Text
                    style={[
                      styles.optBtnText,
                      accuracyMode === opt.value && styles.optBtnTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* ── Interval Sampling ── */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>⏱ Interval Sampling</Text>
            <View style={styles.btnRow}>
              {INTERVAL_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.optBtn,
                    gpsInterval === opt.value && styles.optBtnActive,
                  ]}
                  onPress={() => handleChangeInterval(opt.value)}
                >
                  <Text
                    style={[
                      styles.optBtnText,
                      gpsInterval === opt.value && styles.optBtnTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* ── Add Marker Input ── */}
          <View style={styles.section}>
            <TextInput
              style={styles.input}
              placeholder="Keterangan marker (lalu tap peta)"
              value={markerName}
              onChangeText={setMarkerName}
            />
            <Button
              title={isLoading ? "Loading..." : "🔄 Muat Ulang Marker"}
              onPress={loadMarkers}
            />
          </View>

          {/* ── Marker List ── */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📌 Daftar Marker</Text>
            <FlatList
              data={markers}
              keyExtractor={(item) => item.id.toString()}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <View style={styles.listItem}>
                  <Text style={styles.listItemText}>
                    {item.nama} ({item.lat.toFixed(4)}, {item.lon.toFixed(4)})
                  </Text>
                  <TouchableOpacity
                    style={styles.btnBlue}
                    onPress={() => cekMarker(item)}
                  >
                    <Text style={styles.btnWhiteText}>Cek</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.btnRed}
                    onPress={() => deleteMarker(item.id, item.nama)}
                  >
                    <Text style={styles.btnWhiteText}>Hapus</Text>
                  </TouchableOpacity>
                </View>
              )}
            />
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  loading: { flex: 1, justifyContent: "center", alignItems: "center" },
  footer: {
    maxHeight: 320,
    backgroundColor: "white",
    borderTopWidth: 1,
    borderColor: "#ddd",
  },
  section: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  sectionTitle: {
    fontWeight: "bold",
    fontSize: 13,
    color: "#374151",
    marginBottom: 5,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  timerText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#dc2626",
  },
  infoSmall: { fontSize: 12, color: "#6b7280" },
  // Experiment button
  expBtn: {
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 4,
  },
  expBtnStart: { backgroundColor: "#16a34a" },
  expBtnStop: { backgroundColor: "#dc2626" },
  expBtnText: { color: "white", fontWeight: "bold", fontSize: 14 },
  // Option buttons
  btnRow: { flexDirection: "row", gap: 6 },
  optBtn: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#2563eb",
    alignItems: "center",
  },
  optBtnActive: { backgroundColor: "#2563eb" },
  optBtnText: { fontSize: 11, color: "#2563eb", fontWeight: "600" },
  optBtnTextActive: { color: "white" },
  // Input
  input: {
    borderWidth: 1,
    borderColor: "#aaa",
    padding: 6,
    marginBottom: 5,
    borderRadius: 5,
    fontSize: 13,
  },
  // Marker list
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  listItemText: { flex: 1, fontSize: 11, color: "#374151" },
  btnBlue: {
    backgroundColor: "#2563eb",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
    marginLeft: 4,
  },
  btnRed: {
    backgroundColor: "#dc2626",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
    marginLeft: 4,
  },
  btnWhiteText: { color: "white", fontSize: 11, fontWeight: "bold" },
});
