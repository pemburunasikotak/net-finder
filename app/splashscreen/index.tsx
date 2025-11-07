import { Text, View } from "react-native";

export default function SplashScreenLayout() {

    console.log('MASUK INDEX TSX SPLASH SCREEN');
//   useEffect(() => {
//     const timer = setTimeout(() => {
//       router.replace("/(tabs)");
//     }, 5000); // ⏱️ setelah 3 detik langsung ke halaman utama
//     return () => clearTimeout(timer);
//   }, []);
  return (
    <View style={{backgroundColor:'red', flex:1, justifyContent:'center', alignItems:'center'}}>
        <Text>Splash Screen</Text>
    </View>
    // <View
    //   style={{
    //     flex: 1,
    //     backgroundColor: "#0284c7", // biru laut
    //     justifyContent: "center",
    //     alignItems: "center",
    //   }}
    // >
    //   <Stack
    //     screenOptions={{
    //       headerShown: false,
    //       animation: "none",
    //     }}
    //   />

    //   {/* Logo / Icon Laut */}
    //   <Image
    //     source={require("../../assets/jaringikan.png")} // ganti sesuai nama file logomu
    //     style={{
    //       width: 100,
    //       height: 100,
    //       marginBottom: 20,
    //       resizeMode: "contain",
    //     }}
    //   />

    //   {/* Judul Aplikasi */}
    //   <Text
    //     style={{
    //       fontSize: 22,
    //       fontWeight: "bold",
    //       color: "white",
    //       letterSpacing: 1,
    //       marginBottom: 8,
    //     }}
    //   >
    //     Pelacakan Jaring Ikan
    //   </Text>

    //   {/* Subtitle kecil */}
    //   <Text
    //     style={{
    //       fontSize: 14,
    //       color: "#e0f2fe",
    //       marginBottom: 30,
    //     }}
    //   >
    //     Memantau pergerakan dan posisi jaring secara real-time
    //   </Text>

    //   {/* Animasi Loading */}
    //   <ActivityIndicator size="large" color="#ffffff" />
    // </View>
  );
}
