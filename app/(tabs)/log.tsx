import * as FileSystem from "expo-file-system/legacy";
import { useFocusEffect } from "expo-router";
import * as Sharing from "expo-sharing";
import * as SQLite from "expo-sqlite";
import React, { useCallback, useState } from "react";
import {
    Alert,
    FlatList,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";

// ─── Types ────────────────────────────────────────────────────────────────────
interface SesiLog {
    id: number;
    waktu_mulai: string;
    waktu_selesai: string;
    durasi_detik: number;
    interval_ms: number;
    mode_akurasi: string;
    baterai_awal: number;
    baterai_akhir: number;
    akurasi_rata: number;
    akurasi_min: number;
    akurasi_max: number;
    jumlah_sampel: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const db = SQLite.openDatabaseSync("lokasi.db");

function formatDuration(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

function drainRate(s: SesiLog): string {
    if (s.durasi_detik <= 0) return "-";
    const durationHours = s.durasi_detik / 3600;
    const drain = ((s.baterai_awal - s.baterai_akhir) * 100) / durationHours;
    return `${drain.toFixed(1)}%/jam`;
}

function batteryDiff(s: SesiLog): string {
    const diff = (s.baterai_awal - s.baterai_akhir) * 100;
    return `${diff >= 0 ? "-" : "+"}${Math.abs(diff).toFixed(1)}%`;
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function LogScreen() {
    const [sessions, setSessions] = useState<SesiLog[]>([]);
    const [refreshing, setRefreshing] = useState(false);

    const loadSessions = useCallback(() => {
        try {
            const rows = db.getAllSync<SesiLog>(
                "SELECT * FROM sesi_log ORDER BY id DESC"
            );
            setSessions(rows);
        } catch (e) {
            console.error("Gagal load sesi log:", e);
        }
    }, []);

    // Reload setiap kali tab ini difokus
    useFocusEffect(
        useCallback(() => {
            loadSessions();
        }, [loadSessions])
    );

    const onRefresh = () => {
        setRefreshing(true);
        loadSessions();
        setRefreshing(false);
    };

    const deleteSession = (id: number) => {
        Alert.alert("Hapus Sesi", "Yakin hapus log sesi ini?", [
            { text: "Batal", style: "cancel" },
            {
                text: "Hapus",
                style: "destructive",
                onPress: () => {
                    db.runSync("DELETE FROM sesi_log WHERE id = ?", [id]);
                    loadSessions();
                },
            },
        ]);
    };

    const clearAll = () => {
        Alert.alert("Hapus Semua", "Hapus semua log sesi eksperimen?", [
            { text: "Batal", style: "cancel" },
            {
                text: "Hapus Semua",
                style: "destructive",
                onPress: () => {
                    db.runSync("DELETE FROM sesi_log");
                    setSessions([]);
                },
            },
        ]);
    };

    // ── Export CSV ──────────────────────────────────────────────────────────────
    const exportCSV = async () => {
        if (sessions.length === 0) {
            Alert.alert("Tidak ada data", "Belum ada sesi log untuk diekspor.");
            return;
        }

        const header = [
            "No",
            "Waktu Mulai",
            "Waktu Selesai",
            "Durasi (detik)",
            "Interval (ms)",
            "Mode Akurasi",
            "Baterai Awal (%)",
            "Baterai Akhir (%)",
            "Drain (%/jam)",
            "Akurasi Rata2 (m)",
            "Akurasi Min (m)",
            "Akurasi Maks (m)",
            "Jumlah Sampel",
        ].join(",");

        const rows = sessions.map((s, i) => {
            const drain =
                s.durasi_detik > 0
                    ? (((s.baterai_awal - s.baterai_akhir) * 100) / (s.durasi_detik / 3600)).toFixed(2)
                    : "0";
            return [
                i + 1,
                `"${s.waktu_mulai}"`,
                `"${s.waktu_selesai}"`,
                s.durasi_detik,
                s.interval_ms,
                `"${s.mode_akurasi}"`,
                (s.baterai_awal * 100).toFixed(1),
                (s.baterai_akhir * 100).toFixed(1),
                drain,
                s.akurasi_rata.toFixed(2),
                s.akurasi_min.toFixed(2),
                s.akurasi_max.toFixed(2),
                s.jumlah_sampel,
            ].join(",");
        });

        const csvContent = [header, ...rows].join("\n");
        const fileName = `netfinder_log_${Date.now()}.csv`;
        const fileUri = `${FileSystem.documentDirectory}${fileName}`;

        try {
            await FileSystem.writeAsStringAsync(fileUri, csvContent, {
                encoding: FileSystem.EncodingType.UTF8,
            });
            const isAvailable = await Sharing.isAvailableAsync();
            if (isAvailable) {
                await Sharing.shareAsync(fileUri, {
                    mimeType: "text/csv",
                    dialogTitle: "Export Log Sesi GPS",
                    UTI: "public.comma-separated-values-text",
                });
            } else {
                Alert.alert("Tersimpan", `File CSV disimpan di:\n${fileUri}`);
            }
        } catch (e) {
            console.error("Gagal export CSV:", e);
            Alert.alert("Error", "Gagal mengekspor file CSV.");
        }
    };

    // ─── Render ─────────────────────────────────────────────────────────────────
    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>📋 Log Eksperimen GPS</Text>
                <Text style={styles.headerSub}>{sessions.length} sesi tercatat</Text>
            </View>

            {/* Action buttons */}
            <View style={styles.actionRow}>
                <TouchableOpacity style={styles.btnExport} onPress={exportCSV}>
                    <Text style={styles.btnText}>📤 Export CSV</Text>
                </TouchableOpacity>
                {sessions.length > 0 && (
                    <TouchableOpacity style={styles.btnClear} onPress={clearAll}>
                        <Text style={styles.btnText}>🗑 Hapus Semua</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Session list */}
            {sessions.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Text style={styles.emptyIcon}>🔬</Text>
                    <Text style={styles.emptyText}>Belum ada sesi eksperimen</Text>
                    <Text style={styles.emptyHint}>
                        Buka halaman Peta → Mulai Eksperimen
                    </Text>
                </View>
            ) : (
                <FlatList
                    data={sessions}
                    keyExtractor={(item) => item.id.toString()}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                    }
                    contentContainerStyle={{ paddingBottom: 20 }}
                    renderItem={({ item, index }) => (
                        <View style={styles.card}>
                            {/* Card header */}
                            <View style={styles.cardHeader}>
                                <View style={styles.cardBadge}>
                                    <Text style={styles.cardBadgeText}>#{sessions.length - index}</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.cardDate}>{item.waktu_mulai}</Text>
                                    <Text style={styles.cardDuration}>
                                        Durasi: {formatDuration(item.durasi_detik)}
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    onPress={() => deleteSession(item.id)}
                                    style={styles.deleteBtn}
                                >
                                    <Text style={styles.deleteBtnText}>✕</Text>
                                </TouchableOpacity>
                            </View>

                            {/* Stats grid */}
                            <View style={styles.grid}>
                                <GridCell label="Interval" value={`${item.interval_ms / 1000} dtk`} />
                                <GridCell label="Mode GPS" value={item.mode_akurasi} />
                                <GridCell
                                    label="Baterai Awal"
                                    value={`${(item.baterai_awal * 100).toFixed(0)}%`}
                                />
                                <GridCell
                                    label="Baterai Akhir"
                                    value={`${(item.baterai_akhir * 100).toFixed(0)}%`}
                                />
                                <GridCell
                                    label="Konsumsi"
                                    value={batteryDiff(item)}
                                    color="#dc2626"
                                />
                                <GridCell label="Drain Rate" value={drainRate(item)} color="#dc2626" />
                                <GridCell
                                    label="Akurasi Rata2"
                                    value={`${item.akurasi_rata.toFixed(1)} m`}
                                    color="#2563eb"
                                />
                                <GridCell
                                    label="Min-Maks"
                                    value={`${item.akurasi_min.toFixed(0)}-${item.akurasi_max.toFixed(0)} m`}
                                />
                                <GridCell label="Sampel GPS" value={`${item.jumlah_sampel} titik`} />
                            </View>
                        </View>
                    )}
                />
            )}
        </View>
    );
}

// ─── GridCell ─────────────────────────────────────────────────────────────────
function GridCell({
    label,
    value,
    color,
}: {
    label: string;
    value: string;
    color?: string;
}) {
    return (
        <View style={gridStyles.cell}>
            <Text style={gridStyles.label}>{label}</Text>
            <Text style={[gridStyles.value, color ? { color } : {}]}>{value}</Text>
        </View>
    );
}

const gridStyles = StyleSheet.create({
    cell: {
        width: "33%",
        paddingVertical: 5,
        paddingHorizontal: 4,
    },
    label: { fontSize: 10, color: "#9ca3af", marginBottom: 1 },
    value: { fontSize: 13, fontWeight: "bold", color: "#1f2937" },
});

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#f3f4f6" },
    header: {
        backgroundColor: "#1e40af",
        paddingTop: 50,
        paddingHorizontal: 20,
        paddingBottom: 16,
    },
    headerTitle: {
        color: "white",
        fontSize: 20,
        fontWeight: "bold",
    },
    headerSub: {
        color: "#bfdbfe",
        fontSize: 13,
        marginTop: 2,
    },
    actionRow: {
        flexDirection: "row",
        gap: 10,
        padding: 12,
    },
    btnExport: {
        flex: 1,
        backgroundColor: "#16a34a",
        paddingVertical: 10,
        borderRadius: 8,
        alignItems: "center",
    },
    btnClear: {
        flex: 1,
        backgroundColor: "#dc2626",
        paddingVertical: 10,
        borderRadius: 8,
        alignItems: "center",
    },
    btnText: { color: "white", fontWeight: "bold", fontSize: 14 },
    // Empty state
    emptyContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        paddingBottom: 80,
    },
    emptyIcon: { fontSize: 56, marginBottom: 12 },
    emptyText: { fontSize: 18, fontWeight: "bold", color: "#374151", marginBottom: 6 },
    emptyHint: { fontSize: 14, color: "#9ca3af", textAlign: "center" },
    // Card
    card: {
        backgroundColor: "white",
        marginHorizontal: 12,
        marginBottom: 10,
        borderRadius: 12,
        overflow: "hidden",
        elevation: 2,
        shadowColor: "#000",
        shadowOpacity: 0.07,
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 4,
    },
    cardHeader: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#eff6ff",
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: "#dbeafe",
        gap: 10,
    },
    cardBadge: {
        backgroundColor: "#2563eb",
        borderRadius: 14,
        paddingHorizontal: 8,
        paddingVertical: 3,
    },
    cardBadgeText: { color: "white", fontWeight: "bold", fontSize: 12 },
    cardDate: { fontSize: 12, color: "#374151", fontWeight: "600" },
    cardDuration: { fontSize: 11, color: "#6b7280" },
    deleteBtn: {
        padding: 4,
        backgroundColor: "#fee2e2",
        borderRadius: 8,
    },
    deleteBtnText: { color: "#dc2626", fontWeight: "bold", fontSize: 14 },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        padding: 8,
        paddingTop: 10,
    },
});
