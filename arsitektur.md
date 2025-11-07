# Alur Kerja Sistem Pelacakan Lokasi Bubu

Berikut adalah diagram alur sistem berdasarkan langkah kerja yang dijelaskan.

```mermaid
flowchart TD
    A[Mulai] --> B[Inisialisasi GPS]
    B -->|Modul react-native-geolocation-service| C{Izin Lokasi Diberikan?}
    C -->|Tidak| D[Tampilkan Peringatan: Izin Lokasi Ditolak]
    D --> A
    C -->|Ya| E[Ambil Koordinat: Latitude dan Longitude]

    E --> F[Penandaan Lokasi - Maps Picker]
    F -->|Pengguna memilih titik di peta| G[Tekan tombol 'Simpan Lokasi']

    G --> H[Penyimpanan Data]
    H -->|Simpan ke SQLite Offline| I[Data Koordinat Tersimpan]

    I --> J[Pelacakan Lokasi - Tracking]
    J -->|Ambil Data dari SQLite| K[Tampilkan Marker Lokasi di Peta]

    K --> L[Selesai]
