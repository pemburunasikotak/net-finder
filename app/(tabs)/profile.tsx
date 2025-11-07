import React from "react";
import {
  Alert,
  Image,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const Profile = () => {
  const handleContact = () => {
    Alert.alert(
      "Hubungi Pengembang",
      "Pilih metode kontak:",
      [
        {
          text: "📧 Email",
          onPress: () =>
            Linking.openURL("mailto:tjaya@example.com?subject=Kontak Pengembang"),
        },
        {
          text: "💬 WhatsApp",
          onPress: () =>
            Linking.openURL("https://wa.me/6281234567890?text=Halo, saya ingin menghubungi pengembang."),
        },
        { text: "Batal", style: "cancel" },
      ],
      { cancelable: true }
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>👨‍💻 Tim Pengembang</Text>
      <Text style={styles.subtitle}>Dikembangkan oleh:</Text>

      <View style={styles.devRow}>
        <View style={styles.devCard}>
          <Image
            source={{ uri: "https://media.licdn.com/dms/image/v2/D5603AQHv1-g-tvgDRg/profile-displayphoto-shrink_400_400/profile-displayphoto-shrink_400_400/0/1722999376412?e=1763596800&v=beta&t=HiKft3W_rwC3mZX1FpMP39xjnn6n3gNe5RT1hUnkSAc" }}
            style={styles.avatar}
          />
          <Text style={styles.devName}>Teguh Junian K</Text>
          <Text style={styles.devRole}>tjunian@ppns.ac.id</Text>
        </View>
        <View style={styles.devCard}>
          <Image
            source={{ uri: "https://media.licdn.com/dms/image/v2/D5603AQGFLh-oaFnwQg/profile-displayphoto-shrink_800_800/profile-displayphoto-shrink_800_800/0/1672801786924?e=1763596800&v=beta&t=xIcfGzNo5oQLRyoTMLk5vXK516OSWcyimZBSd8hL7M4" }}
            style={styles.avatar}
          />
          <Text style={styles.devName}>Santi Febrianti</Text>
          <Text style={styles.devRole}>santifebrianti@ppns.ac.id</Text>
        </View>
      </View>
        <View style={styles.devCard}>
          <Image
            source={{ uri: "https://media.licdn.com/dms/image/v2/D5603AQFum3qnp0DSfQ/profile-displayphoto-shrink_400_400/profile-displayphoto-shrink_400_400/0/1720849528908?e=1763596800&v=beta&t=ZyARdxnqAgzi5DYEklYUTDg5PyQYB0u3mhc9xsYpPW0" }}
            style={styles.avatar}
          />
          <Text style={styles.devName}>Moh Saiful</Text>
          <Text style={styles.devRole}>saiful.rahman@ppns.ac.id</Text>
        </View>

      <TouchableOpacity style={styles.contactButton} onPress={handleContact}>
        <Text style={styles.contactText}>📧 Hubungi Pengembang</Text>
      </TouchableOpacity>

      <Text style={styles.footer}>Versi Aplikasi 1.0.0</Text>
    </View>
  );
};

export default Profile;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f9fafb",
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 5,
    color: "#111827",
  },
  subtitle: {
    fontSize: 16,
    color: "#6b7280",
    marginBottom: 25,
  },
  devRow: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    width: "100%",
    marginBottom: 25,
  },
  devCard: {
    alignItems: "center",
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: "#e5e7eb",
  },
  devName: {
    fontSize: 17,
    fontWeight: "600",
    color: "#1f2937",
  },
  devRole: {
    fontSize: 14,
    color: "#6b7280",
  },
  contactButton: {
    backgroundColor: "#2563eb",
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 20,
  },
  contactText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  footer: {
    marginTop: 30,
    fontSize: 14,
    color: "#9ca3af",
  },
});
