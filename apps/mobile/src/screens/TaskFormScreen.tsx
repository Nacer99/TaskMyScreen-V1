
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { useAuth } from "@clerk/expo";
import { ApiError, isProPlan, toStoredImageUrl, uploadImage, type Plan } from "../lib/api";
import { compressImage, MAX_SOURCE_BYTES, SUPPORTED_TYPES } from "../lib/image";
import { useNav } from "../lib/navigation";
import { cancelTask, scheduleTask } from "../lib/notifications";
import { useCreateTask, useDeleteTask, useTask, useUpdateTask } from "../lib/queries";
import { useTheme } from "../lib/theme";
import { AuthImage } from "../components/AuthImage";
import { ImageViewer } from "../components/ImageViewer";
import { Button, Centered, ErrorState, Header, IconButton } from "../components/ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface Picked {
  uri: string;
  width: number;
  height: number;
}

interface TaskFormScreenProps {
  id?: string;
  reschedule?: boolean;
  plan: Plan;
  sharedImageUri?: string;
}

const fmtDate = (d: Date | null) =>
  d ? d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "Pick a date";

const fmtTime = (d: Date | null) =>
  d ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "Pick a time";

export function TaskFormScreen({
  id,
  reschedule,
  plan,
  sharedImageUri,
}: TaskFormScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNav();
  const { getToken } = useAuth();
  const isEditing = !!id;
  const isPro = isProPlan(plan);

  // FREE can view an existing task (incl. its image) but not edit it. The API enforces this too (403 PLAN_RESTRICTED).
  const readOnly = isEditing && !isPro;

  const { data: existing, isLoading, isError, error, refetch } = useTask(id);
  const create = useCreateTask();
  const update = useUpdateTask();
  const del = useDeleteTask();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [due, setDue] = useState<Date | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [viewer, setViewer] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const hydrated = useRef(false);
  const handledSharedImage = useRef<string | null>(null);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scheduleY = useRef(0);

  useEffect(() => {
    if (existing && !hydrated.current) {
      hydrated.current = true;
      setTitle(existing.title);
      setDescription(existing.description ?? "");
      setDue(new Date(existing.dueAt));
      setExistingImageUrl(existing.imageUrl);
    }
  }, [existing]);

  // Load the image received from Android sharing into the same state as a gallery-selected image.
  useEffect(() => {
    if (!sharedImageUri || handledSharedImage.current === sharedImageUri) return;

    handledSharedImage.current = sharedImageUri;

    let cancelled = false;

    Image.getSize(
      sharedImageUri,
      (width, height) => {
        if (cancelled) return;

        setPicked({
          uri: sharedImageUri,
          width,
          height,
        });
      },
      () => {
        if (cancelled) return;

        Alert.alert(
          "Unable to open image",
          "The shared image could not be loaded. Please try sharing it again.",
        );
      },
    );

    return () => {
      cancelled = true;
    };
  }, [sharedImageUri]);

  // Coming from a notification's "Reschedule": land on the date/time controls.
  useEffect(() => {
    if (reschedule && existing) {
      setTimeout(
        () => scroller.current?.scrollTo({ y: scheduleY.current, animated: true }),
        250,
      );
    }
  }, [reschedule, existing]);

  const pickDate = () =>
    DateTimePickerAndroid.open({
      value: due ?? new Date(),
      mode: "date",
      onChange: (e, d) => {
        if (e.type !== "set" || !d) return;

        const next = new Date(due ?? new Date().setHours(12, 0, 0, 0));
        next.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
        setDue(next);
      },
    });

  const pickTime = () =>
    DateTimePickerAndroid.open({
      value: due ?? new Date(),
      mode: "time",
      onChange: (e, d) => {
        if (e.type !== "set" || !d) return;

        const next = new Date(due ?? new Date());
        next.setHours(d.getHours(), d.getMinutes(), 0, 0);
        setDue(next);
      },
    });

  const pickImage = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
    });

    if (r.canceled || !r.assets[0]) return;

    const a = r.assets[0];

    if (a.mimeType && !SUPPORTED_TYPES.has(a.mimeType)) {
      Alert.alert("Unsupported file type", "Use JPEG, PNG, WebP or GIF.");
      return;
    }

    const fileSize = a.fileSize ?? new File(a.uri).size;

    if (fileSize > MAX_SOURCE_BYTES) {
      Alert.alert("Image too large", "Maximum size is 5MB.");
      return;
    }

    setPicked({
      uri: a.uri,
      width: a.width,
      height: a.height,
    });
  };

  const submit = async () => {
    setFormError(null);

    const t = title.trim();

    if (!t) return setFormError("Title is required.");
    if (t.length > 150) return setFormError("Title must be 150 characters or fewer.");
    if (description.length > 2000) return setFormError("Description must be 2000 characters or fewer.");
    if (!due) return setFormError("Please pick a date and time.");

    setSaving(true);

    try {
      let imageUrl = existingImageUrl ?? undefined;

      if (picked) {
        let uri: string;

        try {
          uri = await compressImage(picked);
        } catch {
          return setFormError("Couldn't process that image. Try a different one.");
        }

        const up = await uploadImage(uri, () => getToken());
        imageUrl = toStoredImageUrl(up.objectPath);
      }

      const data = {
        title: t,
        description: description.trim(),
        dueAt: due.toISOString(),
        ...(imageUrl ? { imageUrl } : {}),
      };

      const saved = id
        ? await update.mutateAsync({ id, data })
        : await create.mutateAsync(data);

      // Only schedule from what the backend confirmed.
      await scheduleTask(saved, plan);
      nav.back();
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) {
        Alert.alert("Monthly limit reached", "Upgrade to Pro for unlimited tasks.");
        nav.replace({ name: "upgrade" });
      } else if (e instanceof ApiError && e.status === 403) {
        setFormError("Editing a task requires a Pro plan.");
      } else {
        setFormError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    Alert.alert("Delete this task?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          if (!id) return;

          try {
            await del.mutateAsync(id);
            await cancelTask(id);
            nav.back();
          } catch (e) {
            Alert.alert(
              "Couldn't delete",
              e instanceof ApiError ? e.message : "Please try again.",
            );
          }
        },
      },
    ]);

  if (isEditing && isLoading) {
    return (
      <Centered>
        <ActivityIndicator color={colors.primary} />
      </Centered>
    );
  }

  if (isEditing && isError) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Header title="Edit Task" onBack={nav.back} />
        <ErrorState
          message={
            error instanceof ApiError && error.status === 404
              ? "This task no longer exists."
              : "Couldn't load this task."
          }
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  const input = {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    color: colors.foreground,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
  } as const;

  const label = {
    color: colors.mutedFg,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 8,
  } as const;

  const hasImage = !!picked || !!existingImageUrl;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Header
        title={isEditing ? "Edit Task" : "New Task"}
        onBack={nav.back}
        right={
          isEditing
            ? <IconButton name="trash-outline" label="Delete task" onPress={remove} color={colors.destructive} />
            : undefined
        }
      />

      <ScrollView
        ref={scroller}
        contentContainerStyle={{
  padding: 16,
  paddingBottom: 120 + insets.bottom,
  gap: 20,
}}
        keyboardShouldPersistTaps="handled"
      >
        {readOnly && (
          <View
            style={{
              padding: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
            }}
          >
            <Text style={{ color: colors.mutedFg }}>
              Editing is a Pro feature. You can view this task, but upgrade to make changes.
            </Text>
          </View>
        )}

        {reschedule && !readOnly && (
          <View style={{ padding: 12, borderRadius: 12, backgroundColor: colors.primary + "1A" }}>
            <Text style={{ color: colors.primary, fontWeight: "600" }}>
              Choose a new date and time to reschedule this reminder.
            </Text>
          </View>
        )}

        <View>
          <Text style={label}>Title</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            editable={!readOnly}
            placeholder="Enter task title..."
            placeholderTextColor={colors.mutedFg}
            maxLength={150}
            style={[input, { height: 56, fontSize: 18 }]}
          />
        </View>

        <View>
          <Text style={label}>Description (Optional)</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            editable={!readOnly}
            placeholder="Add details..."
            placeholderTextColor={colors.mutedFg}
            multiline
            maxLength={2000}
            style={[input, { minHeight: 110, paddingTop: 12, textAlignVertical: "top" }]}
          />
        </View>

        <View onLayout={(e) => (scheduleY.current = e.nativeEvent.layout.y)}>
          <Text style={label}>Schedule</Text>

          <View style={{ flexDirection: "row", gap: 12 }}>
            {([
              ["calendar-outline", fmtDate(due), pickDate],
              ["time-outline", fmtTime(due), pickTime],
            ] as const).map(([icon, text, onPress]) => (
              <Pressable
                key={icon}
                onPress={onPress}
                disabled={readOnly}
                accessibilityRole="button"
                style={[
                  input,
                  {
                    flex: 1,
                    height: 52,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    borderColor: reschedule && !readOnly ? colors.primary : colors.border,
                    opacity: readOnly ? 0.6 : 1,
                  },
                ]}
              >
                <Ionicons name={icon} size={18} color={colors.mutedFg} />
                <Text style={{ color: due ? colors.foreground : colors.mutedFg, fontSize: 15 }}>
                  {text}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={label}>Image Attachment (Optional)</Text>
          </View>

          {hasImage ? (
            <View
              style={{
                borderRadius: 14,
                overflow: "hidden",
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.card,
              }}
            >
              {/* Viewing stays available in read-only mode — only editing is restricted. */}
              <Pressable
                onPress={() => setViewer(true)}
                accessibilityRole="button"
                accessibilityLabel="View image full screen"
              >
                {picked ? (
                  <Image
                    source={{ uri: picked.uri }}
                    style={{ width: "100%", height: 200 }}
                    resizeMode="cover"
                  />
                ) : (
                  <AuthImage imageUrl={existingImageUrl} style={{ width: "100%", height: 200 }} />
                )}
              </Pressable>

              {!readOnly && (
                <View style={{ flexDirection: "row", gap: 8, position: "absolute", top: 8, right: 8 }}>
                  <Pressable
                    onPress={pickImage}
                    accessibilityLabel="Replace image"
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: colors.background + "E6",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons name="swap-horizontal" size={18} color={colors.foreground} />
                  </Pressable>

                  {picked && (
                    <Pressable
                      onPress={() => setPicked(null)}
                      accessibilityLabel="Remove new image"
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        backgroundColor: colors.background + "E6",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Ionicons name="close" size={18} color={colors.foreground} />
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          ) : (
            !readOnly && (
              <Pressable
                onPress={pickImage}
                accessibilityRole="button"
                style={{
                  height: 84,
                  borderRadius: 14,
                  borderWidth: 2,
                  borderStyle: "dashed",
                  borderColor: colors.border,
                  backgroundColor: colors.card,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                }}
              >
                <Ionicons name="image-outline" size={22} color={colors.mutedFg} />
                <Text style={{ color: colors.mutedFg, fontWeight: "500" }}>
                  Attach a screenshot or photo
                </Text>
              </Pressable>
            )
          )}

          {!hasImage && readOnly && (
            <Text style={{ color: colors.mutedFg }}>No image attached.</Text>
          )}
        </View>

        {!!formError && (
          <Text style={{ color: colors.destructive, fontSize: 14 }}>
            {formError}
          </Text>
        )}
      </ScrollView>

      {!readOnly && (
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            paddingHorizontal: 16,
            paddingTop: 16,
            paddingBottom: insets.bottom + 16,
            backgroundColor: colors.background,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <Button
            title={isEditing ? "Save Changes" : "Create Task"}
            onPress={submit}
            loading={saving}
          />
        </View>
      )}

      <ImageViewer
        visible={viewer}
        onClose={() => setViewer(false)}
        localUri={picked?.uri}
        imageUrl={picked ? null : existingImageUrl}
      />
    </View>
  );
}
