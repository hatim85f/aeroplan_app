import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';

export default function SalesFilterPicker({
  label,
  onSelect,
  options = [],
  placeholder = 'All',
  searchable = false,
  value,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((option) => String(option.value) === String(value));
  const displayLabel = selected?.shortLabel || selected?.label || placeholder;

  const visibleOptions = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const lower = query.trim().toLowerCase();
    return options.filter((o) => (o.label || '').toLowerCase().includes(lower));
  }, [options, query, searchable]);

  const handleSelect = (option) => {
    onSelect(option.value);
    setOpen(false);
    setQuery('');
  };

  const handleClose = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={styles.field}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <View style={styles.valueRow}>
          <Text numberOfLines={1} style={styles.valueText}>{displayLabel}</Text>
          <Ionicons color={colors.textMuted} name="chevron-down" size={15} />
        </View>
      </Pressable>

      <Modal animationType="fade" transparent visible={open} onRequestClose={handleClose}>
        <Pressable onPress={handleClose} style={styles.backdrop}>
          <Pressable style={styles.pickerCard}>
            <Text style={styles.title}>Select {label}</Text>
            {searchable && (
              <View style={styles.searchBox}>
                <Ionicons color={colors.textMuted} name="search" size={16} />
                <TextInput
                  autoFocus
                  onChangeText={setQuery}
                  placeholder={`Search ${label.toLowerCase()}...`}
                  placeholderTextColor={colors.textMuted}
                  style={styles.searchInput}
                  value={query}
                />
                {query.length > 0 && (
                  <Pressable onPress={() => setQuery('')}>
                    <Ionicons color={colors.textMuted} name="close-circle" size={16} />
                  </Pressable>
                )}
              </View>
            )}
            <ScrollView contentContainerStyle={styles.optionGrid} showsVerticalScrollIndicator={false}>
              {visibleOptions.map((option) => {
                const active = String(option.value) === String(value);
                return (
                  <Pressable
                    key={`${label}-${option.value || 'all'}`}
                    onPress={() => handleSelect(option)}
                    style={[styles.option, active && styles.optionActive]}
                  >
                    <Text numberOfLines={1} style={[styles.optionText, active && styles.optionTextActive]}>
                      {option.shortLabel || option.label}
                    </Text>
                  </Pressable>
                );
              })}
              {visibleOptions.length === 0 && (
                <Text style={styles.noResults}>No results for "{query}"</Text>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexBasis: '31%',
    flexGrow: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  fieldLabel: {
    color: colors.textSecondary,
    fontSize: scaleFont(10),
    fontWeight: '900',
  },
  valueRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    minHeight: 28,
  },
  valueText: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  backdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(7,18,47,0.25)',
    flex: 1,
    justifyContent: 'center',
    padding: globalWidth('5%'),
  },
  pickerCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    maxHeight: '72%',
    padding: globalWidth('4%'),
    width: '100%',
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  searchBox: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  searchInput: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(13),
  },
  noResults: {
    color: colors.textMuted,
    fontSize: scaleFont(13),
    paddingVertical: 12,
    textAlign: 'center',
    width: '100%',
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  option: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexBasis: '30%',
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 8,
  },
  optionActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  optionText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  optionTextActive: {
    color: colors.white,
  },
});
