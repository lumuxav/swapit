import { registerRootComponent } from "expo";
import React, { useState, useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

const site = "https://swapit-theta.vercel.app";
const categories = [
  "",
  "Phones",
  "Computers",
  "Electronics",
  "Fashion",
  "Home",
  "Sports",
  "Other",
];
const local = [
  "Byonna",
  "Amasimu",
  "Kompyuta",
  "Ebyuma",
  "Engoye",
  "Awaka",
  "Emizannyo",
  "Ebirala",
];
function Button({ text, onPress, primary = false, selected }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        (primary || selected) && s.primary,
        pressed && { opacity: 0.65 },
      ]}
    >
      <Text style={[s.label, (primary || selected) && { color: "#fff" }]}>
        {text}
      </Text>
    </Pressable>
  );
}
function Photo({ item, large = false }) {
  const size = large ? s.large : s.thumb;
  return item.photo?.startsWith("data:image/jpeg;base64,") ? (
    <Image
      accessibilityLabel={item.title}
      source={{ uri: item.photo }}
      resizeMode={large ? "contain" : "cover"}
      style={size}
    />
  ) : (
    <View style={[s.blank, size]}>
      <Image
        source={require("./assets/icon.png")}
        style={s.emptyMark}
        accessibilityLabel={item.category}
      />
    </View>
  );
}
function Market() {
  const [lg, language] = useState(false),
    [term, search] = useState(""),
    [area, location] = useState(""),
    [cat, category] = useState(""),
    [items, show] = useState([]),
    [more, next] = useState(false),
    [loading, busy] = useState(true),
    [error, failed] = useState(false),
    [detail, open] = useState(null);
  const controller = useRef(null),
    offset = useRef(0);
  const t = (en, luganda) => (lg ? luganda : en);
  const unavailable = t(
    "Unable to open this link.",
    "Tetuyinza kuggulawo mukutu guno.",
  );
  function follow(path) {
    Linking.openURL(site + path).catch(() => Alert.alert(unavailable));
  }
  function url(item) {
    return "/item/" + encodeURIComponent(item.id);
  }
  async function load(start = 0) {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    offset.current = start;
    busy(true);
    failed(false);
    const timer = setTimeout(() => request.abort(), 18000);
    try {
      const response = await fetch(site + "/api/feed", {
        method: "POST",
        credentials: "omit",
        signal: request.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          p_term: term.trim(),
          p_category: cat,
          p_area: area.trim(),
          p_offset: start,
          p_sort: "new",
        }),
      });
      if (!response.ok) throw Error();
      const { data } = await response.json();
      if (!Array.isArray(data)) throw Error();
      if (request !== controller.current) return;
      const page = data.slice(0, 12);
      show((old) =>
        start
          ? [...old, ...page.filter((x) => !old.some((y) => y.id === x.id))]
          : page,
      );
      next(data.length > 12);
    } catch {
      if (request === controller.current) failed(true);
    } finally {
      clearTimeout(timer);
      if (request === controller.current) busy(false);
    }
  }
  useEffect(() => {
    show([]);
    next(false);
    failed(false);
    busy(true);
    const timer = setTimeout(() => load(), 350);
    return () => {
      clearTimeout(timer);
      controller.current?.abort();
      controller.current = null;
    };
  }, [term, area, cat]);
  const wants = (item) => t("Wants ", "Ayagala ") + (item.wants || "—");
  const value = (item) =>
    item.est_value_ugx
      ? "UGX " + Number(item.est_value_ugx).toLocaleString("en-UG")
      : "";
  const input = {
    style: s.input,
    placeholderTextColor: "#546d6d",
    maxLength: 100,
    returnKeyType: "search",
    onSubmitEditing: () => load(),
  };
  return (
    <SafeAreaView style={s.page}>
      <StatusBar barStyle="dark-content" />
      <View style={s.head}>
        <View style={s.row}>
          <Image
            source={require("./assets/logo.png")}
            accessibilityLabel="SwapIt"
            style={s.logo}
            resizeMode="contain"
          />
          <Button
            text={lg ? "English" : "Luganda"}
            onPress={() => language(!lg)}
          />
          <Button
            text={t("+ Post", "+ Teekako")}
            primary
            onPress={() => follow("/post")}
          />
        </View>
        <View style={s.row}>
          <TextInput
            {...input}
            accessibilityLabel={t("Search", "Noonya")}
            placeholder={t("Search items or wants", "Noonya ebintu")}
            value={term}
            onChangeText={search}
          />
          <TextInput
            {...input}
            style={[s.input, { flex: 0.54 }]}
            accessibilityLabel={t("Area", "Ekitundu")}
            placeholder={t("All areas", "Ebitundu")}
            value={area}
            onChangeText={location}
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.row}
        >
          {categories.map((key, i) => (
            <Button
              key={key}
              text={lg ? local[i] : key || "All items"}
              selected={key === cat}
              onPress={() => category(key)}
            />
          ))}
        </ScrollView>
      </View>
      <FlatList
        data={items}
        keyExtractor={(x) => x.id}
        contentContainerStyle={s.list}
        refreshing={loading && items.length > 0 && !offset.current}
        onRefresh={() => load()}
        keyboardDismissMode="on-drag"
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => open(item)}
            style={s.card}
          >
            <Photo item={item} />
            <View style={s.grow}>
              <Text style={s.muted}>{item.area}</Text>
              <Text numberOfLines={2} style={s.title}>
                {item.title}
              </Text>
              <Text style={s.label} numberOfLines={2}>
                {wants(item)}
              </Text>
              <Text style={s.muted}>{value(item)}</Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          !loading && !error ? (
            <Text style={s.muted}>
              {t(
                "No matches. Try another search.",
                "Tewali bikwatagana. Ddamu onoonye.",
              )}
            </Text>
          ) : null
        }
        ListFooterComponent={
          loading ? (
            <ActivityIndicator color="#0E5A66" />
          ) : error ? (
            <Button
              text={t("Could not load. Retry", "Ddamu ogezeeko")}
              onPress={() => load(offset.current)}
            />
          ) : more ? (
            <Button
              text={t("Show more", "Laba ebirala")}
              onPress={() => load(offset.current + 12)}
            />
          ) : null
        }
      />
      <View style={[s.row, { padding: 12 }]}>
        <View style={s.grow}>
          <Button
            text={t("My swaps", "Bye mpanyisiganya")}
            onPress={() => follow("/swaps")}
          />
        </View>
        <View style={s.grow}>
          <Button
            text={t("My account", "Akawunti yange")}
            onPress={() => follow("/account")}
          />
        </View>
      </View>
      <Modal
        visible={!!detail}
        onRequestClose={() => open(null)}
        animationType="slide"
      >
        {detail && (
          <SafeAreaView style={s.page}>
            <ScrollView contentContainerStyle={s.list}>
              <View style={s.row}>
                <Button
                  text={t("Close", "Ggalawo")}
                  onPress={() => open(null)}
                />
                <View style={s.grow} />
                <Button
                  text={t("Share", "Gabana")}
                  onPress={() =>
                    Share.share({
                      message: detail.title + " · " + site + url(detail),
                    }).catch(() => Alert.alert(unavailable))
                  }
                />
              </View>
              <Photo item={detail} large />
              <Text style={s.brand}>{detail.title}</Text>
              <Text style={s.muted}>
                {[detail.area, detail.condition, value(detail)]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <Text style={s.title}>{wants(detail)}</Text>
              <Text style={s.description}>{detail.description}</Text>
              <Button
                primary
                text={t(
                  "View and offer on SwapIt ↗",
                  "Laba era oweeyo ku SwapIt ↗",
                )}
                onPress={() => follow(url(detail))}
              />
              <Text style={s.muted}>
                {t(
                  "Sign in on the website to send an offer. Never send a deposit.",
                  "Yingira ku mukutu okuwaayo ekintu. Tosindika nsimbi mu maaso.",
                )}
              </Text>
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </SafeAreaView>
  );
}
function App() {
  return (
    <SafeAreaProvider>
      <Market />
    </SafeAreaProvider>
  );
}
registerRootComponent(App);
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#f6faf9" },
  head: { padding: 12, gap: 10, backgroundColor: "white" },
  logo: { flex: 1, height: 36, maxWidth: 133, marginRight: "auto" },
  emptyMark: { width: 44, height: 44, borderRadius: 10 },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  grow: { flex: 1, gap: 4 },
  brand: {
    fontSize: 24,
    fontWeight: "800",
    color: "#093947",
    letterSpacing: -0.8,
  },
  title: { fontSize: 18, fontWeight: "700", color: "#15222B" },
  muted: { color: "#516968", fontSize: 14 },
  description: { fontSize: 16, lineHeight: 24, color: "#304944" },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    height: 48,
    borderWidth: 1,
    borderColor: "#c7deda",
    borderRadius: 14,
    color: "#183839",
    fontSize: 15,
  },
  list: { padding: 14, gap: 14 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#fff",
    padding: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#dfece9",
  },
  button: {
    borderRadius: 14,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: "#E4F5EF",
  },
  primary: { backgroundColor: "#0E5A66" },
  label: { color: "#0E5A66", fontSize: 15, fontWeight: "600" },
  blank: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E4F5EF",
  },
  thumb: { width: "38%", aspectRatio: 1, borderRadius: 14 },
  large: { width: "100%", aspectRatio: 1.2, borderRadius: 18 },
});
