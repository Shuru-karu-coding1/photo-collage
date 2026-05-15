import React, { ReactNode, useMemo, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
  Alert,
  Image,
  NativeTouchEvent,
  PanResponder,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

type TransformValue = {
  x: number;
  y: number;
  scale: number;
  rotate: number;
};

type LayoutCell = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type LayoutConfig = {
  label: string;
  cells: LayoutCell[];
};

type LayoutKey = 'two' | 'three' | 'four' | 'five';

const DEFAULT_PHOTOS = [
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=900&q=80',
];

const BG_COLORS = ['#f5f1e8', '#151515', '#dfe9f3', '#f7d9d3', '#d7ead7', '#e6ddff'];
const TEXT_COLORS = ['#ffffff', '#111111', '#ffcc33', '#3be7b8', '#ff6b6b'];

const LAYOUTS: Record<LayoutKey, LayoutConfig> = {
  two: {
    label: '2 GRID',
    cells: [
      { left: 0, top: 0, width: 50, height: 100 },
      { left: 50, top: 0, width: 50, height: 100 },
    ],
  },
  three: {
    label: '3 GRID',
    cells: [
      { left: 0, top: 0, width: 50, height: 100 },
      { left: 50, top: 0, width: 50, height: 50 },
      { left: 50, top: 50, width: 50, height: 50 },
    ],
  },
  four: {
    label: '4 GRID',
    cells: [
      { left: 0, top: 0, width: 50, height: 50 },
      { left: 50, top: 0, width: 50, height: 50 },
      { left: 0, top: 50, width: 50, height: 50 },
      { left: 50, top: 50, width: 50, height: 50 },
    ],
  },
  five: {
    label: '5 GRID',
    cells: [
      { left: 0, top: 0, width: 50, height: 33.33 },
      { left: 0, top: 33.33, width: 50, height: 33.34 },
      { left: 0, top: 66.67, width: 50, height: 33.33 },
      { left: 50, top: 0, width: 50, height: 50 },
      { left: 50, top: 50, width: 50, height: 50 },
    ],
  },
};

const makeTransforms = (count: number) =>
  Array.from({ length: count }, () => ({ x: 0, y: 0, scale: 1, rotate: 0 }));

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function distance(touches: NativeTouchEvent['touches']) {
  if (touches.length < 2) {
    return 0;
  }
  const [first, second] = touches;
  return Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY);
}

function angle(touches: NativeTouchEvent['touches']) {
  if (touches.length < 2) {
    return 0;
  }
  const [first, second] = touches;
  return Math.atan2(second.pageY - first.pageY, second.pageX - first.pageX);
}

function BarControl({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <View style={styles.controlBlock}>
      <View style={styles.controlHeader}>
        <Text style={styles.controlLabel}>
          {label}: {Math.round(value)}
        </Text>
        <View style={styles.stepperRow}>
          <Pressable style={styles.stepButton} onPress={() => onChange(clamp(value - 4, 0, max))}>
            <Text style={styles.stepText}>-</Text>
          </Pressable>
          <Pressable style={styles.stepButton} onPress={() => onChange(clamp(value + 4, 0, max))}>
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.sliderTrack}>
        <View style={[styles.sliderFill, { width: `${(value / max) * 100}%` }]} />
      </View>
    </View>
  );
}

function ToolbarButton({
  children,
  onPress,
  active,
}: {
  children: ReactNode;
  onPress: () => void;
  active?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.toolbarButton, active && styles.toolbarActive]}>
      <Text style={styles.toolbarText}>{children}</Text>
    </Pressable>
  );
}

function LayoutThumb({
  layout,
  selected,
  onPress,
}: {
  layout: LayoutConfig;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.layoutButton, selected && styles.layoutActive]}>
      <View style={styles.layoutMini}>
        {layout.cells.map((cell, index) => (
          <View
            key={index}
            style={[
              styles.layoutCell,
              {
                left: `${cell.left}%`,
                top: `${cell.top}%`,
                width: `${cell.width}%`,
                height: `${cell.height}%`,
              },
            ]}
          />
        ))}
      </View>
      <Text style={styles.layoutLabel}>{layout.label}</Text>
    </Pressable>
  );
}

function TransformableImage({
  uri,
  radius,
  value,
  active,
  onPick,
  onChange,
}: {
  uri: string;
  radius: number;
  value: TransformValue;
  active: boolean;
  onPick: () => void;
  onChange: (value: TransformValue) => void;
}) {
  const start = useRef(value);
  const gesture = useRef({ distance: 1, angle: 0, time: 0 });

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          const now = Date.now();
          if (now - gesture.current.time < 280) {
            onChange({ x: 0, y: 0, scale: 1, rotate: 0 });
          }
          gesture.current.time = now;
          start.current = value;
          gesture.current.distance = distance(event.nativeEvent.touches) || 1;
          gesture.current.angle = angle(event.nativeEvent.touches);
          onPick();
        },
        onPanResponderMove: (event, drag) => {
          const touches = event.nativeEvent.touches;
          if (touches.length > 1) {
            const nextDistance = distance(touches) || gesture.current.distance;
            const nextAngle = angle(touches);
            onChange({
              x: start.current.x + drag.dx,
              y: start.current.y + drag.dy,
              scale: clamp(start.current.scale * (nextDistance / gesture.current.distance), 0.65, 3.4),
              rotate: start.current.rotate + (nextAngle - gesture.current.angle),
            });
            return;
          }
          onChange({
            ...value,
            x: start.current.x + drag.dx,
            y: start.current.y + drag.dy,
          });
        },
      }),
    [onChange, onPick, value]
  );

  return (
    <View style={[styles.photoClip, { borderRadius: radius }, active && styles.activeCell]}>
      <Image
        {...responder.panHandlers}
        source={{ uri }}
        style={[
          styles.photo,
          {
            transform: [
              { translateX: value.x },
              { translateY: value.y },
              { scale: value.scale },
              { rotate: `${value.rotate}rad` },
            ],
          },
        ]}
      />
    </View>
  );
}

function FreeTransformableImage({
  uri,
  value,
  left,
  top,
  onChange,
}: {
  uri: string;
  value: TransformValue;
  left: number;
  top: number;
  onChange: (value: TransformValue) => void;
}) {
  const start = useRef(value);
  const gesture = useRef({ distance: 1, angle: 0, time: 0 });

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          const now = Date.now();
          if (now - gesture.current.time < 280) {
            onChange({ x: 0, y: 0, scale: 1, rotate: 0 });
          }
          gesture.current.time = now;
          start.current = value;
          gesture.current.distance = distance(event.nativeEvent.touches) || 1;
          gesture.current.angle = angle(event.nativeEvent.touches);
        },
        onPanResponderMove: (event, drag) => {
          const touches = event.nativeEvent.touches;
          if (touches.length > 1) {
            const nextDistance = distance(touches) || gesture.current.distance;
            const nextAngle = angle(touches);
            onChange({
              x: start.current.x + drag.dx,
              y: start.current.y + drag.dy,
              scale: clamp(start.current.scale * (nextDistance / gesture.current.distance), 0.45, 3.5),
              rotate: start.current.rotate + (nextAngle - gesture.current.angle),
            });
            return;
          }
          onChange({ ...value, x: start.current.x + drag.dx, y: start.current.y + drag.dy });
        },
      }),
    [onChange, value]
  );

  return (
    <View
      {...responder.panHandlers}
      style={[
        styles.freePhoto,
        {
          left,
          top,
          transform: [
            { translateX: value.x },
            { translateY: value.y },
            { scale: value.scale },
            { rotate: `${value.rotate}rad` },
          ],
        },
      ]}>
      <Image source={{ uri }} style={styles.freeImage} />
    </View>
  );
}

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const [photoUris, setPhotoUris] = useState(DEFAULT_PHOTOS);
  const [screen, setScreen] = useState<'gallery' | 'editor'>('gallery');
  const [layoutKey, setLayoutKey] = useState<LayoutKey>('two');
  const [selectedImage, setSelectedImage] = useState(0);
  const [cellImages, setCellImages] = useState([0, 1]);
  const [transforms, setTransforms] = useState(makeTransforms(2));
  const [freeTransforms, setFreeTransforms] = useState(makeTransforms(4));
  const [spacing, setSpacing] = useState(8);
  const [radius, setRadius] = useState(18);
  const [mode, setMode] = useState<'grid' | 'free'>('grid');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [bgColor, setBgColor] = useState(BG_COLORS[0]);
  const [textColor, setTextColor] = useState(TEXT_COLORS[0]);
  const [fontStyle, setFontStyle] = useState<'normal' | 'italic'>('normal');
  const [textItems, setTextItems] = useState<
    { id: string; text: string; color: string; fontStyle: 'normal' | 'italic' }[]
  >([]);

  const layout = LAYOUTS[layoutKey];
  const canvasSize = Math.min(width - 28, 440);
  const dark = theme === 'dark';
  const collageImages = layout.cells.map((_, index) => photoUris[cellImages[index] % photoUris.length]);

  function chooseLayout(key: LayoutKey) {
    setLayoutKey(key);
    setTransforms(makeTransforms(LAYOUTS[key].cells.length));
    setCellImages(Array.from({ length: LAYOUTS[key].cells.length }, (_, index) => index % photoUris.length));
    setScreen('editor');
  }

  function updateCell(index: number, next: TransformValue) {
    setTransforms((current) => current.map((item, cellIndex) => (cellIndex === index ? next : item)));
  }

  function updateFree(index: number, next: TransformValue) {
    setFreeTransforms((current) => current.map((item, itemIndex) => (itemIndex === index ? next : item)));
  }

  function addText() {
    setTextItems((current) => [
      ...current,
      { id: Date.now().toString(), text: 'MEMORY', color: textColor, fontStyle },
    ]);
  }

  function removeText(id: string) {
    setTextItems((current) => current.filter((item) => item.id !== id));
  }

  async function exportCollage() {
    try {
      await Share.share({
        message: `Canvas Craft collage: ${LAYOUTS[layoutKey].label}, spacing ${Math.round(spacing)}, radius ${Math.round(radius)}`,
      });
    } catch {
      Alert.alert('Export unavailable', 'Sharing is not available on this device.');
    }
  }

  async function importPhotos() {
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Alert.alert('Permission needed', 'Allow photo library access to import photos.');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 10,
        quality: 1,
      });

      if (result.canceled) {
        return;
      }

      const importedUris = result.assets.map((asset) => asset.uri).filter(Boolean);
      const newUris = importedUris.filter((uri) => !photoUris.includes(uri));

      if (newUris.length === 0) {
        Alert.alert('Already imported', 'Those photos are already in your collection.');
        return;
      }

      setPhotoUris((current) => [...current, ...newUris]);
      setSelectedImage(photoUris.length);
      setScreen('editor');
    } catch {
      Alert.alert('Import unavailable', 'Could not open your photo library on this device.');
    }
  }

  function renderTextItems() {
    return textItems.map((item, index) => (
      <View key={item.id} style={[styles.overlayTextRow, { top: 22 + index * 46 }]}>
        <TextInput
          value={item.text}
          onChangeText={(text) =>
            setTextItems((current) => current.map((next) => (next.id === item.id ? { ...next, text } : next)))
          }
          style={[
            styles.overlayText,
            {
              color: item.color,
              fontStyle: item.fontStyle,
              textShadowColor: dark ? '#000' : '#fff',
            },
          ]}
        />
        <Pressable
          accessibilityLabel="Remove text"
          onPress={() => removeText(item.id)}
          style={styles.removeTextButton}>
          <Text style={styles.removeTextButtonText}>X</Text>
        </Pressable>
      </View>
    ));
  }

  function renderCanvas() {
    if (mode === 'free') {
      return (
        <View style={[styles.canvas, { width: canvasSize, height: canvasSize, backgroundColor: bgColor }]}>
          {photoUris.slice(0, 4).map((uri, index) => (
            <FreeTransformableImage
              key={`${uri}-${index}`}
              uri={uri}
              left={28 + (index % 2) * 110}
              top={32 + Math.floor(index / 2) * 120}
              value={freeTransforms[index] ?? { x: 0, y: 0, scale: 1, rotate: 0 }}
              onChange={(next) => updateFree(index, next)}
            />
          ))}
          {renderTextItems()}
        </View>
      );
    }

    return (
      <View style={[styles.canvas, { width: canvasSize, height: canvasSize, backgroundColor: bgColor, padding: spacing }]}>
        {layout.cells.map((cell, index) => (
          <View
            key={index}
            style={[
              styles.cellFrame,
              {
                left: `${cell.left}%`,
                top: `${cell.top}%`,
                width: `${cell.width}%`,
                height: `${cell.height}%`,
                padding: spacing / 2,
              },
            ]}>
            <TransformableImage
              uri={collageImages[index]}
              radius={radius}
              active={cellImages[index] === selectedImage}
              value={transforms[index]}
              onPick={() => {
                setCellImages((current) => current.map((item, cellIndex) => (cellIndex === index ? selectedImage : item)));
              }}
              onChange={(next) => updateCell(index, next)}
            />
          </View>
        ))}
        {renderTextItems()}
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.app, dark ? styles.darkApp : styles.lightApp]}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, dark ? styles.lightText : styles.darkText]}>GALLERY</Text>
          <Text style={[styles.subtitle, dark ? styles.mutedDark : styles.mutedLight]}>Canvas Craft</Text>
        </View>
        <Pressable onPress={() => setScreen(screen === 'gallery' ? 'editor' : 'gallery')} style={styles.homeButton}>
          <Text style={styles.homeText}>{screen === 'gallery' ? 'EDIT' : 'HOME'}</Text>
        </Pressable>
      </View>

      {screen === 'gallery' ? (
        <ScrollView contentContainerStyle={styles.galleryScreen}>
          <Text style={[styles.sectionTitle, dark ? styles.lightText : styles.darkText]}>CHOOSE LAYOUT</Text>
          <View style={styles.layoutGrid}>
            {(Object.keys(LAYOUTS) as LayoutKey[]).map((key) => (
              <LayoutThumb key={key} layout={LAYOUTS[key]} selected={layoutKey === key} onPress={() => chooseLayout(key)} />
            ))}
          </View>

          <Text style={[styles.sectionTitle, dark ? styles.lightText : styles.darkText]}>PICK IMAGES</Text>
          <View style={styles.photoPicker}>
            {photoUris.map((uri, index) => (
              <Pressable
                key={`${uri}-${index}`}
                onPress={() => setSelectedImage(index)}
                style={[styles.pickItem, selectedImage === index && styles.pickActive]}>
                <Image source={{ uri }} style={styles.pickImage} />
              </Pressable>
            ))}
          </View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.editorScreen}>
          <View style={styles.modeRow}>
            <ToolbarButton active={mode === 'grid'} onPress={() => setMode('grid')}>
              GRID
            </ToolbarButton>
            <ToolbarButton active={mode === 'free'} onPress={() => setMode('free')}>
              FREE FORM
            </ToolbarButton>
            <ToolbarButton active={!dark} onPress={() => setTheme(dark ? 'light' : 'dark')}>
              {dark ? 'LIGHT' : 'DARK'}
            </ToolbarButton>
          </View>

          {renderCanvas()}

          <View style={styles.controlPanel}>
            <Text style={[styles.controlLabel, dark ? styles.lightText : styles.darkText]}>IMAGE COLLECTION</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.editorPicker}>
              {photoUris.map((uri, index) => (
                <Pressable
                  key={`${uri}-editor-${index}`}
                  onPress={() => setSelectedImage(index)}
                  style={[styles.editorPickItem, selectedImage === index && styles.pickActive]}>
                  <Image source={{ uri }} style={styles.pickImage} />
                </Pressable>
              ))}
            </ScrollView>

            <BarControl label="RADIUS" value={radius} max={48} onChange={setRadius} />
            <BarControl label="SPACING" value={spacing} max={28} onChange={setSpacing} />

            <Text style={[styles.controlLabel, dark ? styles.lightText : styles.darkText]}>BACKGROUND</Text>
            <View style={styles.swatchRow}>
              {BG_COLORS.map((color) => (
                <Pressable
                  key={color}
                  onPress={() => setBgColor(color)}
                  style={[styles.swatch, { backgroundColor: color }, bgColor === color && styles.swatchActive]}
                />
              ))}
            </View>

            <Text style={[styles.controlLabel, dark ? styles.lightText : styles.darkText]}>TEXT STYLE</Text>
            <View style={styles.swatchRow}>
              {TEXT_COLORS.map((color) => (
                <Pressable
                  key={color}
                  onPress={() => setTextColor(color)}
                  style={[styles.swatch, { backgroundColor: color }, textColor === color && styles.swatchActive]}
                />
              ))}
              <ToolbarButton active={fontStyle === 'italic'} onPress={() => setFontStyle(fontStyle === 'italic' ? 'normal' : 'italic')}>
                ITALIC
              </ToolbarButton>
            </View>

            <View style={styles.actionRow}>
              <ToolbarButton onPress={addText}>ADD TEXT</ToolbarButton>
              <ToolbarButton onPress={importPhotos}>IMPORT</ToolbarButton>
              <ToolbarButton onPress={exportCollage}>EXPORT</ToolbarButton>
            </View>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
  },
  darkApp: {
    backgroundColor: '#242424',
  },
  lightApp: {
    backgroundColor: '#f6f7f8',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  lightText: {
    color: '#ffffff',
  },
  darkText: {
    color: '#171717',
  },
  mutedDark: {
    color: '#d7d7d7',
  },
  mutedLight: {
    color: '#575757',
  },
  homeButton: {
    backgroundColor: '#dedede',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  homeText: {
    color: '#1f1f1f',
    fontWeight: '900',
  },
  galleryScreen: {
    gap: 16,
    padding: 16,
    paddingBottom: 100,
  },
  editorScreen: {
    alignItems: 'center',
    gap: 14,
    padding: 14,
    paddingBottom: 110,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  layoutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  layoutButton: {
    backgroundColor: '#303030',
    borderRadius: 8,
    padding: 8,
    width: '47%',
  },
  layoutActive: {
    borderColor: '#38bdf8',
    borderWidth: 3,
  },
  layoutMini: {
    aspectRatio: 1,
    backgroundColor: '#d8d8d8',
    borderRadius: 8,
    overflow: 'hidden',
  },
  layoutCell: {
    backgroundColor: '#d8d8d8',
    borderColor: '#2d2d2d',
    borderWidth: 1.5,
    position: 'absolute',
  },
  layoutLabel: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    marginTop: 6,
  },
  photoPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  editorPicker: {
    gap: 8,
    paddingVertical: 4,
  },
  pickItem: {
    borderRadius: 8,
    height: 78,
    overflow: 'hidden',
    width: 78,
  },
  pickActive: {
    borderColor: '#38bdf8',
    borderWidth: 3,
  },
  pickImage: {
    height: '100%',
    width: '100%',
  },
  editorPickItem: {
    borderRadius: 8,
    height: 58,
    overflow: 'hidden',
    width: 58,
  },
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  toolbarButton: {
    alignItems: 'center',
    backgroundColor: '#e3e3e3',
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  toolbarActive: {
    backgroundColor: '#38bdf8',
  },
  toolbarText: {
    color: '#202020',
    fontSize: 13,
    fontWeight: '900',
  },
  canvas: {
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  cellFrame: {
    position: 'absolute',
  },
  photoClip: {
    backgroundColor: '#d8d8d8',
    flex: 1,
    overflow: 'hidden',
  },
  activeCell: {
    borderColor: '#38bdf8',
    borderWidth: 2,
  },
  photo: {
    height: '120%',
    left: '-10%',
    position: 'absolute',
    top: '-10%',
    width: '120%',
  },
  freePhoto: {
    height: 170,
    position: 'absolute',
    width: 170,
  },
  freeImage: {
    borderRadius: 10,
    height: '100%',
    width: '100%',
  },
  overlayTextRow: {
    alignSelf: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    maxWidth: '92%',
    position: 'absolute',
  },
  overlayText: {
    flexShrink: 1,
    fontSize: 30,
    fontWeight: '900',
    minWidth: 180,
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  removeTextButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#171717',
    borderRadius: 8,
    borderWidth: 2,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  removeTextButtonText: {
    color: '#171717',
    fontSize: 15,
    fontWeight: '900',
  },
  controlPanel: {
    gap: 4,
    maxWidth: 440,
    width: '100%',
  },
  controlBlock: {
    gap: 6,
    marginTop: 4,
  },
  controlHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  controlLabel: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    marginTop: 4,
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stepButton: {
    alignItems: 'center',
    backgroundColor: '#e3e3e3',
    borderRadius: 8,
    height: 30,
    justifyContent: 'center',
    width: 34,
  },
  stepText: {
    color: '#202020',
    fontSize: 18,
    fontWeight: '900',
  },
  sliderTrack: {
    backgroundColor: '#d9d9d9',
    borderRadius: 999,
    height: 9,
    overflow: 'hidden',
  },
  sliderFill: {
    backgroundColor: '#38bdf8',
    height: '100%',
  },
  swatchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 8,
  },
  swatch: {
    borderColor: '#f4f4f4',
    borderRadius: 18,
    borderWidth: 2,
    height: 34,
    width: 34,
  },
  swatchActive: {
    borderColor: '#38bdf8',
    borderWidth: 4,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    marginTop: 6,
  },
});
