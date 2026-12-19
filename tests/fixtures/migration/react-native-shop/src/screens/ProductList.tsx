import React, { useEffect, useState } from "react";
import { FlatList, Text, Alert } from "react-native";
import { fetchProducts } from "../api/products";
import { scanBarcode } from "../native/scanner";
import { unlockWithBiometrics } from "../native/biometrics";

export function ProductList() {
  const [items, setItems] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { fetchProducts().then(setItems); }, []);
  const onScan = async () => {
    if (!(await unlockWithBiometrics())) return Alert.alert("Locked");
    const code = await scanBarcode();
    Alert.alert("Scanned", code ?? "none");
  };
  return <><Text onPress={onScan}>Scan</Text><FlatList data={items} renderItem={({ item }) => <Text>{item.name}</Text>} /></>;
}
