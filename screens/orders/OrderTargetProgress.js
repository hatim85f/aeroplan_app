import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { getMyForecast } from '../../store/forecasts/forecastApi';
import {
  coverageColor,
  formatMoney,
  formatNumber,
  getChannelId,
  getForecastFromResult,
  getForecastItems,
  getItemChannels,
  getItemProductId,
  getMonthName,
} from '../forecasts/forecastUtils';

/**
 * Live progress of how much the order being created contributes to the rep's
 * monthly target. Only items with an active target assignment (i.e. present
 * in the rep's monthly forecast for the selected channel) count; other items
 * can still be ordered but do not move the bar.
 */
export default function OrderTargetProgress({ channelId, items, token, userDetails }) {
  const role = String(userDetails?.user?.role || '').toLowerCase();
  const isRep = role === 'representative';
  const [forecast, setForecast] = useState(null);
  const now = new Date();

  useEffect(() => {
    if (!token || !isRep) return;
    getMyForecast(token, { year: now.getFullYear(), month: now.getMonth() + 1 })
      .then((result) => setForecast(getForecastFromResult(result)))
      .catch(() => setForecast(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRep, token]);

  const result = useMemo(() => {
    if (!forecast) return null;
    const forecastItems = getForecastItems(forecast);
    const targetValue = Number(forecast.totalMonthlyTargetValue) || 0;
    if (!forecastItems.length || targetValue <= 0) return null;

    const byProduct = new Map();
    forecastItems.forEach((item) => byProduct.set(String(getItemProductId(item)), getItemChannels(item)));

    let assignedValue = 0;
    let assignedCount = 0;
    let totalCount = 0;

    (items || []).forEach((entry) => {
      totalCount += 1;
      const channels = byProduct.get(String(entry.productId));
      if (!channels || !channels.length) return;
      const channel = channelId
        ? channels.find((candidate) => String(getChannelId(candidate)) === String(channelId))
        : channels[0];
      if (!channel) return;
      const basis = channel.targetValueBasis || 'cifUsd';
      const value = basis === 'wholesaleAed'
        ? entry.wholesaleAed
        : basis === 'retailAed'
          ? entry.retailAed
          : entry.cifUsd;
      assignedValue += Number(value) || 0;
      assignedCount += 1;
    });

    return {
      assignedCount,
      assignedValue,
      percentage: (assignedValue / targetValue) * 100,
      targetValue,
      totalCount,
    };
  }, [channelId, forecast, items]);

  if (!isRep || !result) return null;

  const color = coverageColor(result.percentage);
  const monthLabel = `${getMonthName(now.getMonth() + 1)} ${now.getFullYear()}`;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Target Contribution</Text>
        <Text style={[styles.percentage, { color }]}>{formatNumber(result.percentage)}%</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { backgroundColor: color, width: `${Math.min(result.percentage, 100)}%` }]} />
      </View>
      <Text style={styles.meta}>
        This order adds {formatMoney(result.assignedValue)} toward your {monthLabel} target of {formatMoney(result.targetValue)}.
      </Text>
      {result.totalCount > result.assignedCount ? (
        <Text style={styles.note}>
          {result.assignedCount} of {result.totalCount} products count toward your target (assigned items only).
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 9, padding: 14 },
  headerRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  title: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  percentage: { fontSize: scaleFont(15), fontWeight: '900' },
  progressTrack: { backgroundColor: '#d9dce3', borderRadius: 8, height: 8, overflow: 'hidden' },
  progressFill: { borderRadius: 8, height: 8 },
  meta: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  note: { color: colors.warning, fontSize: scaleFont(11), fontWeight: '800' },
});
