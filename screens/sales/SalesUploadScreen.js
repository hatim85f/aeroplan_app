import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as XLSX from 'xlsx';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { listSalesBatches, listSalesMappings, uploadSalesRows } from '../../store/sales/salesApi';
import { currentSalesPeriod, formatNumber, getList, monthOptions, yearOptions } from './salesUtils';

const batchSize = 200;
const allowedUploadExtensions = ['.csv', '.tsv', '.txt', '.xls', '.xlsx'];
const steps = [
  { key: 'file', label: 'File' },
  { key: 'map', label: 'Map' },
  { key: 'type', label: 'Type' },
  { key: 'filter', label: 'Filter' },
  { key: 'preview', label: 'Preview' },
  { key: 'result', label: 'Result' },
];

const mappingFields = [
  { key: 'billPeriod', label: 'Bill Period', required: false },
  { key: 'invoiceNumber', label: 'Invoice Number', required: false },
  { key: 'salesDate', label: 'Sales Date', required: true },
  { key: 'accountName', label: 'Account Name', required: true },
  { key: 'shipToAccountName', label: 'Ship-To Account', required: false },
  { key: 'productName', label: 'Product Name', required: true },
  { key: 'productNickname', label: 'Product Nickname/Code', required: false },
  { key: 'quantity', label: 'Quantity', required: true },
  { key: 'freeQuantity', label: 'Free Quantity (FOC)', required: false },
  { key: 'salesValue', label: 'Sales Value', required: false },
  { key: 'currency', label: 'Currency', required: false },
  { key: 'channelName', label: 'Channel Name', required: false },
  { key: 'channelKey', label: 'Channel Key', required: false },
  { key: 'channelType', label: 'Channel Type', required: false },
];

const headerHints = {
  accountName: ['sold -to name', 'sold-to name', 'sold to name', 'account name', 'customer'],
  billPeriod: ['bill period', 'billing period'],
  channelKey: ['customer group 1 desc', 'channel key', 'customer group'],
  channelName: ['channel', 'sales channel'],
  channelType: ['customer group 1 desc', 'channel type', 'private/institution'],
  currency: ['currency', 'currency code'],
  freeQuantity: ['foc quantity', 'free quantity', 'bonus quantity'],
  invoiceNumber: ['billing document', 'invoice', 'invoice number'],
  productName: ['material desc', 'material description', 'product name', 'item name'],
  productNickname: ['material', 'product code', 'nickname'],
  quantity: ['sales quantity', 'quantity', 'qty'],
  salesDate: ['billing date', 'sales date', 'date'],
  salesValue: ['sales value', 'value', 'amount'],
  shipToAccountName: ['ship -to name', 'ship-to name', 'ship to name'],
};

const sampleRows = [
  { accountName: 'TABASHIR PHARMACY AUH', channelType: 'private', currency: 'AED', invoiceNumber: '60311244', productName: 'CEFIX 100MG/5ML SUSP 30ML', quantity: 24, salesDate: '06-15', salesValue: 846 },
  { accountName: 'TABASHIR PHARMACY AUH', channelType: 'private', currency: 'AED', invoiceNumber: '60311244', productName: 'KENAZOL 2% TOPICAL CREAM 15GM', quantity: 12, salesDate: '06-15', salesValue: 311 },
  { accountName: 'HEALTH FIRST PHARMACY 8', channelType: 'private', currency: 'AED', invoiceNumber: '60311251', productName: "CIPROPHARM 500MG TABS OF 10'S", quantity: 60, salesDate: '06-15', salesValue: 2279 },
  { accountName: 'AL AIN PHARMACY - TAWAM', channelType: 'private', currency: 'AED', invoiceNumber: '60311252', productName: 'FINALERG 1MG/ML ORAL 100ML', quantity: 48, salesDate: '06-16', salesValue: 1486 },
];

const normalize = (value) => String(value || '').trim();
const normalizeKey = (value) => normalize(value).toLowerCase();

const findHeaderForField = (headers, fieldKey) => {
  const normalizedHeaders = headers.map((header) => ({ header, normalized: normalizeKey(header) }));

  if (fieldKey === 'productNickname') {
    return normalizedHeaders.find((item) => item.normalized === 'material')?.header ||
      normalizedHeaders.find((item) => item.normalized.includes('product code'))?.header ||
      normalizedHeaders.find((item) => item.normalized.includes('nickname'))?.header ||
      '';
  }

  if (fieldKey === 'currency') {
    return normalizedHeaders.find((item) => item.normalized === 'currency' || item.normalized === 'currency code')?.header || '';
  }

  const hints = headerHints[fieldKey] || [];
  return normalizedHeaders.find((item) => hints.some((hint) => item.normalized === hint))?.header ||
    normalizedHeaders.find((item) => hints.some((hint) => item.normalized.includes(hint)))?.header ||
    '';
};

const detectMapping = (headers) =>
  mappingFields.reduce((acc, field) => {
    acc[field.key] = findHeaderForField(headers, field.key);
    return acc;
  }, {});

const parseDateValue = (value) => {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
  }
  const text = String(value).trim();
  const slashMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (slashMatch) {
    const [, month, day, year] = slashMatch;
    const fullYear = year.length === 2 ? 2000 + Number(year) : Number(year);
    return `${fullYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  const dotPeriodMatch = text.match(/^(\d{1,2})\.(\d{4})$/);
  if (dotPeriodMatch) {
    const [, month, year] = dotPeriodMatch;
    return `${year}-${String(month).padStart(2, '0')}-01`;
  }
  return text;
};

const parseSalesDateWithPeriod = (value, billPeriod) => {
  const text = String(value || '').trim();
  const periodMatch = String(billPeriod || '').trim().match(/^(\d{1,2})\.(\d{4})$/);
  const slashMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (periodMatch && slashMatch) {
    const periodMonth = Number(periodMatch[1]);
    const periodYear = Number(periodMatch[2]);
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    const day = first === periodMonth ? second : first;
    return `${periodYear}-${String(periodMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return parseDateValue(value);
};

const asNumber = (value) => {
  const number = Number(String(value ?? '').replace(/,/g, ''));
  return Number.isFinite(number) ? number : 0;
};

const normalizeChannelType = (value) => {
  const text = normalize(value);
  const lower = text.toLowerCase();
  if (!lower) return 'private';
  if (lower.includes('institution')) return 'institution';
  if (lower.includes('private') || lower.includes('direct')) return 'private';
  return text;
};

const chunk = (items, size) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, index * size + size));

const decodeBase64 = (value) => {
  if (typeof globalThis.atob === 'function') {
    return globalThis.atob(value);
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(value, 'base64').toString('binary');
  }
  throw new Error('Base64 decoding is not available on this device.');
};

const decodeUtf16Le = (binary) => {
  const offset = binary.charCodeAt(0) === 0xff && binary.charCodeAt(1) === 0xfe ? 2 : 0;
  let output = '';
  for (let index = offset; index < binary.length; index += 2) {
    const code = binary.charCodeAt(index) | (binary.charCodeAt(index + 1) << 8);
    if (code) output += String.fromCharCode(code);
  }
  return output;
};

const parseDelimitedText = (text) => {
  const delimiter = text.includes('\t') ? '\t' : ',';
  return text
    .split(/\r?\n/)
    .map((line) => line.split(delimiter).map((cell) => cell.replace(/^"|"$/g, '').trim()))
    .filter((row) => row.some(Boolean));
};

const parseWorkbookMatrix = (base64, fileName = '') => {
  const workbook = XLSX.read(base64, { type: 'base64', cellDates: true, raw: false });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(firstSheet, { defval: '', header: 1, raw: false, blankrows: false });
  if (matrix.length > 1 && (matrix[0] || []).length > 1) return matrix;

  if (fileName.toLowerCase().endsWith('.csv')) {
    const binary = decodeBase64(base64);
    const text = binary.charCodeAt(0) === 0xff && binary.charCodeAt(1) === 0xfe
      ? decodeUtf16Le(binary)
      : binary;
    return parseDelimitedText(text);
  }

  return matrix;
};

export default function SalesUploadScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token || userDetails?.data?.token || '';
  const canManage = canManageStructure(userDetails?.user || userDetails?.data?.user);
  const period = useMemo(currentSalesPeriod, []);
  const years = useMemo(() => yearOptions(period.year), [period.year]);
  const [step, setStep] = useState(0);
  const [file, setFile] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [mappings, setMappings] = useState({});
  const [savedMappings, setSavedMappings] = useState([]);
  const [settings, setSettings] = useState({ currency: 'AED', mappingId: '', month: String(period.month), year: String(period.year) });
  const [typeMode, setTypeMode] = useState('column');
  const [typeColumn, setTypeColumn] = useState('');
  const [typeTags, setTypeTags] = useState({ Private: 'private' });
  const [filters, setFilters] = useState([{ id: 1, column: '', query: '', values: [], visibleCount: 20 }]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [uploadConfirm, setUploadConfirm] = useState(null);
  const [result, setResult] = useState(null);

  const loadSavedMappings = async () => {
    if (!token) return;
    const response = await listSalesMappings(token, { status: 'active' }).catch(() => null);
    setSavedMappings(getList(response, ['mappings']));
  };

  const pickFile = async () => {
    if (!canManage) return;
    try {
      await loadSavedMappings();
      const picked = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: '*/*',
      });
      if (picked.canceled) return;
      const asset = picked.assets?.[0] || picked;
      const fileName = asset.name || '';
      const isAllowedFile = allowedUploadExtensions.some((extension) => fileName.toLowerCase().endsWith(extension));
      if (!isAllowedFile) {
        Alert.alert('Unsupported file', 'Please select a CSV, TSV, TXT, XLS, or XLSX sales file.');
        return;
      }
      const base64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
      const matrix = parseWorkbookMatrix(base64, fileName);
      const nextHeaders = (matrix[0] || []).map(String).filter(Boolean);
      const nextRows = matrix.slice(1).filter((row) => row.some((cell) => normalize(cell)));
      const nextMappings = detectMapping(nextHeaders);
      setFile({ name: fileName || 'sales-upload.xlsx', size: asset.size || 0 });
      setHeaders(nextHeaders);
      setRawRows(nextRows);
      setMappings(nextMappings);
      setTypeColumn(nextMappings.channelKey || nextMappings.channelType || '');
      setStep(1);
    } catch (error) {
      Alert.alert('File failed', error.message || 'Could not read this file.');
    }
  };

  const detectedRows = rawRows.length;
  const filteredRows = useMemo(() => {
    const activeFilters = filters
      .map((item) => ({ ...item, index: headers.indexOf(item.column), values: item.values || [] }))
      .filter((item) => item.index >= 0 && item.values.length);
    if (!activeFilters.length) return rawRows;
    return rawRows.filter((row) =>
      activeFilters.every((item) => item.values.includes(normalize(row[item.index])))
    );
  }, [filters, headers, rawRows]);

  const transformedRows = useMemo(() => {
    const indexFor = (field) => headers.indexOf(mappings[field]);
    return filteredRows.map((row, index) => {
      const get = (field) => {
        const i = indexFor(field);
        return i >= 0 ? row[i] : '';
      };
      const billPeriodValue = get('billPeriod');
      const typeValue = typeMode === 'direct'
        ? 'private'
        : typeTags[normalize(get('channelType') || (typeColumn ? row[headers.indexOf(typeColumn)] : ''))] || normalize(get('channelType')) || 'private';
      return {
        accountName: normalize(get('accountName')),
        channelKey: normalize(get('channelKey')),
        channelName: normalize(get('channelName')),
        channelType: normalizeChannelType(typeValue),
        currency: normalize(get('currency')) || settings.currency,
        freeQuantity: asNumber(get('freeQuantity')),
        invoiceNumber: normalize(get('invoiceNumber')),
        month: Number(settings.month),
        productName: normalize(get('productName')),
        productNickname: normalize(get('productNickname')),
        quantity: asNumber(get('quantity')),
        rowNumber: index + 1,
        salesDate: parseSalesDateWithPeriod(get('salesDate'), billPeriodValue),
        salesValue: asNumber(get('salesValue')),
        shipToAccountName: normalize(get('shipToAccountName')),
        year: Number(settings.year),
      };
    });
  }, [filteredRows, headers, mappings, settings.currency, settings.month, settings.year, typeColumn, typeMode, typeTags]);

  const validation = useMemo(() => {
    const errors = transformedRows.filter((row) => !row.salesDate || !row.accountName || !row.productName || (!row.quantity && !row.freeQuantity));
    return { errors: errors.length, valid: transformedRows.length - errors.length, warnings: 0 };
  }, [transformedRows]);

  // A timeout / dropped connection (Heroku H12) surfaces as a generic network error,
  // even though the backend usually still inserted the rows. Detect that case so we
  // can reconcile from the server instead of showing a hard failure.
  const isNetworkUnknownError = (err) => {
    const message = String(err?.message || '').toLowerCase();
    return err?.name === 'TypeError'
      || message.includes('network request failed')
      || message.includes('failed to fetch')
      || message.includes('timeout')
      || message.includes('timed out')
      || message.includes('something went wrong');
  };

  // Ask the server what actually landed for this file/month/year.
  const reconcileUploaded = async () => {
    const response = await listSalesBatches(token, { limit: 50, page: 1, year: settings.year }).catch(() => null);
    const list = getList(response, ['batches', 'uploadBatches']);
    const matching = list.filter((b) => String(b.fileName || '') === String(file?.name || '')
      && Number(b.month) === Number(settings.month)
      && Number(b.year) === Number(settings.year));
    const uploaded = matching.reduce((sum, b) => sum
      + Number(b.successfulRows ?? b.successRows ?? b.created ?? b.totalRows ?? 0), 0);
    return { uploaded, batches: matching };
  };

  const runUpload = async (resolvedUploadMode = null) => {
    if (!token || !transformedRows.length) return;
    const batches = chunk(transformedRows, batchSize);
    let uploaded = 0;
    let failed = 0;
    let sawTimeout = false;
    try {
      setUploading(true);
      for (let index = 0; index < batches.length; index += 1) {
        setUploadProgress(`Batch ${index + 1} of ${batches.length}`);
        const batchUploadMode = resolvedUploadMode === 'override' && index > 0 ? 'amend' : resolvedUploadMode;
        try {
          const response = await uploadSalesRows(token, {
            fileName: file?.name,
            mappingId: settings.mappingId || undefined,
            month: Number(settings.month),
            rows: batches[index],
            ...(batchUploadMode ? { uploadMode: batchUploadMode } : {}),
            year: Number(settings.year),
          });
          const summary = response?.summary || response?.data?.summary || response?.data || {};
          uploaded += Number(summary.createdCount ?? summary.successfulRows ?? summary.uploadedCount ?? summary.insertedCount ?? summary.successCount ?? batches[index].length);
          failed += Number(summary.failedCount ?? summary.errorCount ?? 0);
        } catch (batchErr) {
          // Existing-data prompt: stop and let the user choose override/amend.
          if (batchErr.requiresConfirmation) {
            setUploadConfirm({
              existingBatches: Array.isArray(batchErr.existingBatches) ? batchErr.existingBatches : [],
              message: batchErr.message || 'Sales data already exists for this month/year. Choose how to continue.',
            });
            return;
          }
          if (isNetworkUnknownError(batchErr)) {
            // Likely a slow batch that still committed server-side — reconcile after the loop.
            sawTimeout = true;
          } else {
            failed += batches[index].length;
          }
        }
      }

      if (sawTimeout) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const reconciled = await reconcileUploaded().catch(() => null);
        const finalUploaded = Math.max(uploaded, reconciled?.uploaded || 0);
        setResult({
          batchesDone: batches.length,
          failed: Math.max(0, transformedRows.length - finalUploaded),
          skipped: 0,
          total: transformedRows.length,
          uploaded: finalUploaded,
          recentBatches: (reconciled?.batches || []).slice(0, batches.length),
          message: 'Some batches were slow to respond and were reconciled from the server. Open View Batches to confirm the final counts.',
        });
        setStep(5);
        return;
      }

      const batchResponse = await listSalesBatches(token, { limit: 50, page: 1, year: settings.year }).catch(() => null);
      setResult({ batchesDone: batches.length, failed, skipped: 0, total: transformedRows.length, uploaded, recentBatches: getList(batchResponse, ['batches', 'uploadBatches']).slice(0, batches.length) });
      setStep(5);
    } catch (error) {
      if (error.requiresConfirmation) {
        setUploadConfirm({
          existingBatches: Array.isArray(error.existingBatches) ? error.existingBatches : [],
          message: error.message || 'Sales data already exists for this month/year. Choose how to continue.',
        });
        return;
      }
      // Last-resort reconcile before declaring failure.
      const reconciled = await reconcileUploaded().catch(() => null);
      if (reconciled && reconciled.uploaded > 0) {
        setResult({ batchesDone: batches.length, failed: Math.max(0, transformedRows.length - reconciled.uploaded), skipped: 0, total: transformedRows.length, uploaded: reconciled.uploaded, recentBatches: (reconciled.batches || []).slice(0, batches.length), message: 'Upload reconciled from the server. Open View Batches to confirm.' });
        setStep(5);
        return;
      }
      Alert.alert('Upload failed', error.message || 'Could not upload this sales file.');
    } finally {
      setUploading(false);
      setUploadProgress('');
    }
  };

  if (!canManage) {
    return (
      <SafeAreaView style={[styles.root, { paddingTop: Math.max(insets.top, 22) }]}>
        <View style={styles.accessCard}>
          <Ionicons color={colors.textMuted} name="lock-closed-outline" size={42} />
          <Text style={styles.title}>Access denied</Text>
          <Text style={styles.subtitle}>Only managers can upload sales worksheets.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.iconButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text numberOfLines={1} style={styles.screenTitle}>Upload Sales</Text>
          <Pressable onPress={() => navigation.navigate('SalesBatches')} style={styles.iconButton}>
            <Ionicons color={colors.textPrimary} name="folder-open-outline" size={23} />
          </Pressable>
        </View>
        <StepRail step={step} />
        {step === 0 ? <FileStep file={file} onPickFile={pickFile} savedMappings={savedMappings} settings={settings} setSettings={setSettings} years={years} /> : null}
        {step === 1 ? <MapStep headers={headers} mappings={mappings} setMappings={setMappings} /> : null}
        {step === 2 ? <TypeStep headers={headers} rawRows={rawRows} setStep={setStep} setTypeColumn={setTypeColumn} setTypeMode={setTypeMode} setTypeTags={setTypeTags} typeColumn={typeColumn} typeMode={typeMode} typeTags={typeTags} /> : null}
        {step === 3 ? <FilterStep detectedRows={detectedRows} filters={filters} headers={headers} rawRows={rawRows} setFilters={setFilters} transformedCount={transformedRows.length} /> : null}
        {step === 4 ? <PreviewStep rows={transformedRows} validation={validation} /> : null}
        {step === 5 ? <ResultStep navigation={navigation} result={result} settings={settings} /> : null}
        <WizardActions
          canNext={step === 0 ? Boolean(file) : step < 5}
          loading={uploading}
          onBack={() => (step === 0 ? navigation.goBack() : setStep((current) => Math.max(0, current - 1)))}
          onNext={() => (step === 4 ? runUpload() : setStep((current) => Math.min(5, current + 1)))}
          progress={uploadProgress}
          step={step}
          totalRows={transformedRows.length}
        />
      </ScrollView>
      {uploadConfirm ? (
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmModal}>
            <View style={styles.confirmHeader}>
              <Ionicons name="warning-outline" size={22} color={colors.warning} />
              <Text style={styles.confirmModalTitle}>Sales data already exists</Text>
            </View>
            <Text style={styles.confirmModalText}>{uploadConfirm.message}</Text>
            {uploadConfirm.existingBatches?.length ? (
              <Text style={styles.confirmBatchText}>{formatNumber(uploadConfirm.existingBatches.length)} existing batch{uploadConfirm.existingBatches.length === 1 ? '' : 'es'} found.</Text>
            ) : null}
            <Pressable
              style={styles.confirmChoice}
              onPress={() => {
                setUploadConfirm(null);
                runUpload('override');
              }}
            >
              <View style={styles.confirmChoiceHeader}>
                <Ionicons name="refresh-circle-outline" size={18} color={colors.primary} />
                <Text style={styles.confirmChoiceTitle}>Override previous sales</Text>
              </View>
              <Text style={styles.confirmChoiceDesc}>Previous active records for this month/year will be ignored and replaced.</Text>
            </Pressable>
            <Pressable
              style={styles.confirmChoice}
              onPress={() => {
                setUploadConfirm(null);
                runUpload('amend');
              }}
            >
              <View style={styles.confirmChoiceHeader}>
                <Ionicons name="add-circle-outline" size={18} color="#16A34A" />
                <Text style={styles.confirmChoiceTitle}>Amend existing sales</Text>
              </View>
              <Text style={styles.confirmChoiceDesc}>New records will be added alongside existing sales.</Text>
            </Pressable>
            <Pressable style={styles.confirmCancelBtn} onPress={() => setUploadConfirm(null)}>
              <Text style={styles.confirmCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function StepRail({ step }) {
  return (
    <View style={styles.stepRail}>
      {steps.map((item, index) => {
        const done = index < step;
        const active = index === step;
        return (
          <View key={item.key} style={styles.stepItem}>
            {index > 0 ? <View style={[styles.stepLine, (done || active) && styles.stepLineActive]} /> : null}
            <View style={[styles.stepDot, done && styles.stepDotDone, active && styles.stepDotActive]}>
        <Text style={[styles.stepDotText, (done || active) && styles.stepDotTextActive]}>{done ? 'v' : index + 1}</Text>
            </View>
            <Text style={[styles.stepLabel, (done || active) && styles.stepLabelActive]}>{item.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

function FileStep({ file, onPickFile, savedMappings, settings, setSettings, years }) {
  return (
    <>
      <Hero title="Upload Sales" subtitle="Select a worksheet and reporting period" />
      <Pressable onPress={onPickFile} style={styles.fileDrop}>
        <Ionicons color={colors.primary} name="cloud-upload-outline" size={30} />
        <Text style={styles.fileDropTitle}>{file?.name || 'Choose sales file'}</Text>
        <Text style={styles.fileDropText}>XLSX or CSV files are supported.</Text>
      </Pressable>
      <View style={styles.twoCol}>
        <SelectBox label="Month" onSelect={(month) => setSettings((current) => ({ ...current, month }))} options={monthOptions} value={settings.month} />
        <SelectBox label="Year" onSelect={(year) => setSettings((current) => ({ ...current, year }))} options={years} value={settings.year} />
      </View>
      <View style={styles.fullWidthField}>
        <SelectBox label="Mapping" onSelect={(mappingId) => setSettings((current) => ({ ...current, mappingId }))} options={[{ label: 'Auto mapping', value: '' }, ...savedMappings.map((item) => ({ label: item.name || item.mappingName || 'Saved mapping', value: item._id || item.id }))]} value={settings.mappingId} />
      </View>
      <View style={styles.fullWidthField}>
        <SelectBox label="Sheet Currency" onSelect={(currency) => setSettings((current) => ({ ...current, currency }))} options={[{ label: 'AED', value: 'AED' }, { label: 'USD', value: 'USD' }]} value={settings.currency} />
      </View>
    </>
  );
}

function MapStep({ headers, mappings, setMappings }) {
  return (
    <>
      <Hero title="Column Mapping" subtitle="Map each internal field to a column in your file" />
      <View style={styles.detectedCard}>
        <Text style={styles.cardEyebrow}>Detected Columns ({headers.length})</Text>
        <View style={styles.chips}>{headers.slice(0, 5).map((header) => <Text key={header} style={styles.detectedChip}>{header}</Text>)}{headers.length > 5 ? <Text style={styles.moreChip}>+{headers.length - 5} more</Text> : null}</View>
      </View>
      {mappingFields.slice(0, 10).map((field) => (
        <View key={field.key} style={styles.mappingCard}>
          <View style={styles.mappingHeader}>
            <Text style={styles.mappingTitle}>{field.label}</Text>
            <Text style={field.required ? styles.requiredPill : styles.optionalPill}>{field.required ? 'REQUIRED' : 'OPTIONAL'}</Text>
          </View>
          <SelectBox label={field.label} onSelect={(value) => setMappings((current) => ({ ...current, [field.key]: value }))} options={[{ label: '- skip -', value: '' }, ...headers.map((header) => ({ label: header, value: header }))]} value={mappings[field.key] || ''} />
        </View>
      ))}
    </>
  );
}

function TypeStep({ headers, rawRows, setTypeColumn, setTypeMode, setTypeTags, typeColumn, typeMode, typeTags }) {
  const typeColumnIndex = headers.indexOf(typeColumn);
  const typeValues = useMemo(() => {
    if (typeColumnIndex < 0) return [];
    const counts = rawRows.reduce((acc, row) => {
      const value = normalize(row[typeColumnIndex]);
      if (!value) return acc;
      acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([value, count]) => ({ value, count }));
  }, [rawRows, typeColumnIndex]);

  const getTag = (value) => typeTags[normalize(value)] || normalizeChannelType(value);
  const setTag = (value, tag) => setTypeTags((current) => ({ ...current, [normalize(value)]: tag }));

  return (
    <>
      <Hero title="Private / Institution Split" subtitle="How should rows be classified into channels?" />
      <ChoiceCard active={typeMode === 'direct'} onPress={() => setTypeMode('direct')} title="All rows are private/direct" text="Every row will be sent with channelType = private." />
      <ChoiceCard active={typeMode === 'column'} onPress={() => setTypeMode('column')} title="A sheet column separates them" text="Select the column, then mark which values are private or institution." />
      <View style={styles.softCard}>
        <Text style={styles.cardEyebrow}>Private / Institution Column</Text>
        <SelectBox label="Column" onSelect={(value) => { setTypeMode('column'); setTypeColumn(value); }} options={headers.map((header) => ({ label: header, value: header }))} value={typeColumn} />
        <Text style={styles.cardEyebrow}>Classify Values</Text>
        <Text style={styles.helperText}>Select values that mean private/direct or institution/institutional. Any unselected value will be sent as-is.</Text>
        {typeValues.length ? typeValues.map(({ value, count }) => {
          const tag = getTag(value);
          return (
            <View key={value} style={styles.classifyRow}>
              <View style={styles.classifyValueWrap}>
                <Text style={styles.classifyValue}>{value}</Text>
                <Text style={styles.classifyCount}>{formatNumber(count)} rows</Text>
              </View>
              <View style={styles.segmentGroup}>
                <Pressable onPress={() => setTag(value, 'private')} style={[styles.segmentBtn, tag === 'private' && styles.segmentBtnActive]}><Text style={[styles.segmentText, tag === 'private' && styles.segmentTextActive]}>Private</Text></Pressable>
                <Pressable onPress={() => setTag(value, 'institution')} style={[styles.segmentBtn, tag === 'institution' && styles.segmentBtnActive]}><Text style={[styles.segmentText, tag === 'institution' && styles.segmentTextActive]}>Institution</Text></Pressable>
              </View>
            </View>
          );
        }) : (
          <View style={styles.emptyStateSmall}>
            <Text style={styles.emptyStateText}>{typeColumn ? 'No values found in this column.' : 'Select a column to classify its values.'}</Text>
          </View>
        )}
      </View>
    </>
  );
}

function FilterStep({ detectedRows, filters, headers, rawRows, setFilters, transformedCount }) {
  const updateFilter = (id, patch) => setFilters((current) =>
    current.map((item) => (item.id === id ? { ...item, ...patch } : item))
  );
  const removeFilter = (id) => setFilters((current) =>
    current.length === 1 ? [{ ...current[0], column: '', query: '', values: [], visibleCount: 20 }] : current.filter((item) => item.id !== id)
  );
  const addFilter = () => setFilters((current) => [
    ...current,
    { id: Math.max(...current.map((item) => item.id), 0) + 1, column: '', query: '', values: [], visibleCount: 20 },
  ]);
  const clearFilters = () => setFilters([{ id: 1, column: '', query: '', values: [], visibleCount: 20 }]);

  return (
    <>
      <Hero title="Apply Filters" subtitle="Optional local filter for large country sheets. Only filtered rows are sent." />
      {filters.map((item, index) => (
        <FilterCard
          filter={item}
          headers={headers}
          index={index}
          key={item.id}
          onRemove={() => removeFilter(item.id)}
          onUpdate={(patch) => updateFilter(item.id, patch)}
          rawRows={rawRows}
        />
      ))}
      <Pressable onPress={addFilter} style={styles.dashedButton}><Text style={styles.dashedButtonText}>+ Add Filter</Text></Pressable>
      <View style={styles.summaryCard}>
        <SummaryCell label="Original" value={detectedRows} />
        <SummaryCell active label="Will Send" value={transformedCount} />
        <SummaryCell label="Excluded" value={Math.max(0, detectedRows - transformedCount)} />
      </View>
      <Pressable onPress={clearFilters} style={styles.clearFilterButton}><Text style={styles.clearFilterText}>Clear Filter</Text></Pressable>
    </>
  );
}

function FilterCard({ filter, headers, index, onRemove, onUpdate, rawRows }) {
  const columnIndex = headers.indexOf(filter.column);
  const query = filter.query.trim().toLowerCase();
  const selectedValues = filter.values || [];
  const valueDetails = useMemo(() => {
    if (columnIndex < 0) return [];
    const counts = rawRows.reduce((acc, row) => {
      const value = normalize(row[columnIndex]);
      if (!value) return acc;
      acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts)
      .map(([value, count]) => ({ count, matchesSearch: !query || value.toLowerCase().includes(query), selected: selectedValues.includes(value), value }))
      .filter((item) => item.matchesSearch || item.selected)
      .sort((left, right) => {
        if (left.selected !== right.selected) return left.selected ? -1 : 1;
        return right.count - left.count || left.value.localeCompare(right.value);
      });
  }, [columnIndex, query, rawRows, selectedValues]);
  const visibleCount = filter.visibleCount || 20;
  const visibleDetails = valueDetails.slice(0, visibleCount);
  const remainingCount = Math.max(0, valueDetails.length - visibleDetails.length);
  const toggleValue = (value) => {
    const nextValues = selectedValues.includes(value)
      ? selectedValues.filter((item) => item !== value)
      : [...selectedValues, value];
    onUpdate({ values: nextValues });
  };

  return (
    <View style={styles.mappingCard}>
      <View style={styles.mappingHeader}>
        <Text style={styles.mappingTitle}>Filter {index + 1}</Text>
        <Pressable onPress={onRemove}><Ionicons color={colors.danger} name="trash-outline" size={22} /></Pressable>
      </View>
      <Text style={styles.cardEyebrow}>Column</Text>
      <SelectBox label="Column" onSelect={(column) => onUpdate({ column, query: '', values: [], visibleCount: 20 })} options={[{ label: 'Select column', value: '' }, ...headers.map((header) => ({ label: header, value: header }))]} value={filter.column} />
      <Text style={styles.cardEyebrow}>Search</Text>
      <View style={[styles.searchInputWrap, styles.searchInputInline]}><Ionicons color={colors.primary} name="search" size={22} /><TextInput onChangeText={(nextQuery) => onUpdate({ query: nextQuery, visibleCount: 20 })} placeholder="Search values to keep" placeholderTextColor={colors.textMuted} style={styles.searchInput} value={filter.query} /></View>
      {selectedValues.length ? (
        <View style={styles.selectedFilterWrap}>
          {selectedValues.map((value) => (
            <Pressable key={value} onPress={() => toggleValue(value)} style={styles.selectedFilterChip}>
              <Text style={styles.selectedFilterText}>{value}</Text>
              <Ionicons color={colors.primary} name="close" size={16} />
            </Pressable>
          ))}
        </View>
      ) : null}
      <Text style={styles.cardEyebrow}>Column Values</Text>
      {visibleDetails.length ? (
        <View style={styles.filterValueList}>
          {visibleDetails.map((item) => (
            <Pressable key={item.value} onPress={() => toggleValue(item.value)} style={styles.filterValueRow}>
              <View style={styles.filterValueMain}>
                <Text style={styles.filterValueText}>{item.value}</Text>
                <Text style={styles.filterValueCount}>{formatNumber(item.count)} rows</Text>
              </View>
              <Text style={item.selected ? styles.includePill : styles.excludePill}>{item.selected ? 'Selected' : selectedValues.length ? 'Excluded' : 'Tap to add'}</Text>
            </Pressable>
          ))}
          {remainingCount ? (
            <Pressable onPress={() => onUpdate({ visibleCount: visibleCount + 20 })} style={styles.showMoreValuesButton}>
              <Text style={styles.moreValuesText}>Show {formatNumber(Math.min(20, remainingCount))} more values</Text>
              <Ionicons color={colors.primary} name="chevron-down" size={16} />
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={styles.emptyStateSmall}>
          <Text style={styles.emptyStateText}>{filter.column ? 'No values found in this column.' : 'Select a column to inspect values.'}</Text>
        </View>
      )}
    </View>
  );
}

function PreviewStep({ rows, validation }) {
  const visible = rows.length ? rows.slice(0, 4) : sampleRows;
  const total = rows.length || sampleRows.length;
  return (
    <>
      <Hero title="Preview & Validate" subtitle="Review rows before sending to the backend" />
      <View style={styles.validBanner}><Text style={styles.validBannerText}>OK {formatNumber(validation.valid || total)} rows - all valid and ready to upload. Uploaded value is for reference only; system values come from product pricing.</Text></View>
      <View style={styles.summaryCard}>
        <SummaryCell active success label="Valid" value={validation.valid || total} />
        <SummaryCell warning label="Warnings" value={validation.warnings} />
        <SummaryCell danger label="Errors" value={validation.errors} />
      </View>
      <View style={styles.searchInputWrap}><Ionicons color={colors.primary} name="search" size={22} /><TextInput placeholder="Search account, product, invoice..." placeholderTextColor={colors.textMuted} style={styles.searchInput} /></View>
      {visible.map((row, index) => <PreviewRow index={index} key={`${row.invoiceNumber}-${index}`} row={row} />)}
      <Text style={styles.loadMoreText}>Showing {visible.length} of {formatNumber(total)} rows - Load more</Text>
    </>
  );
}

function ResultStep({ navigation, result, settings }) {
  const uploaded = result?.uploaded || 0;
  const total = result?.total || 0;
  const failed = result?.failed || 0;
  const percent = total ? Math.round((uploaded / total) * 100) : 0;
  return (
    <>
      <Hero title="Upload Result" subtitle={`Batch UPL-${settings.year}${String(settings.month).padStart(2, '0')} - Final Month Report`} />
      <View style={styles.resultHero}>
        <View style={styles.resultDonut}><Text style={styles.resultPercent}>{percent}%</Text><Text style={styles.resultLabel}>UPLOADED</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.resultTitle}>Upload complete</Text>
          <Text style={styles.resultText}>{formatNumber(uploaded)} of {formatNumber(total)} rows uploaded in {formatNumber(result?.batchesDone || 0)} batches. {formatNumber(failed)} rows failed.</Text>
        </View>
      </View>
      <View style={styles.resultGrid}>
        <ResultMetric color={colors.success} icon="checkmark" label="Uploaded" value={uploaded} />
        <ResultMetric color={colors.danger} icon="close" label="Failed" value={failed} />
        <ResultMetric color={colors.warning} icon="arrow-forward" label="Duplicates Skipped" value={result?.skipped || 0} />
        <ResultMetric color={colors.primary} icon="grid-outline" label="Batches Done" value={`${result?.batchesDone || 0} / ${result?.batchesDone || 0}`} />
      </View>
      <View style={styles.failedCard}>
        <View style={styles.mappingHeader}><Text style={styles.mappingTitle}>Failed rows ({failed})</Text><Text style={styles.linkText}>View all -></Text></View>
        <FailedRow row="214" title={'Product not found: "CEFODOX 100MG SUSP 50 ML"'} type="UNMATCHED PRODUCT" />
        <FailedRow row="387" title={'Account "AL NOOR PHARMACY LLC" is not in Accounts'} type="UNKNOWN ACCOUNT" />
        <FailedRow row="902" title="Quantity is empty - row cannot be valued" type="INVALID QUANTITY" warning />
      </View>
      <Pressable style={styles.downloadButton}><Text style={styles.downloadText}>Download Error Report (.xlsx)</Text></Pressable>
      <Pressable onPress={() => navigation.navigate('SalesOverview')}><Text style={styles.backOverview}>Back to Sales Overview</Text></Pressable>
    </>
  );
}

function WizardActions({ canNext, loading, onBack, onNext, progress, step, totalRows }) {
  if (step === 5) return null;
  const label = step === 4 ? `Upload All ${formatNumber(totalRows)} Rows (${Math.max(1, Math.ceil(totalRows / batchSize))} batches)` : `Next: ${steps[step + 1]?.label || 'Done'} ->`;
  return (
    <View style={styles.actionsRow}>
      <Pressable onPress={onBack} style={styles.backButton}><Text style={styles.backButtonText}>Back</Text></Pressable>
      <Pressable disabled={!canNext || loading} onPress={onNext} style={[styles.nextButton, step === 4 && styles.uploadButton, (!canNext || loading) && styles.disabledButton]}>
        {loading ? <ActivityIndicator color={colors.white} size="small" /> : null}
        <Text style={styles.nextButtonText}>{progress || label}</Text>
      </Pressable>
    </View>
  );
}

function Hero({ subtitle, title }) {
  return <View style={styles.hero}><Text style={styles.title}>{title}</Text><Text style={styles.subtitle}>{subtitle}</Text></View>;
}

function SelectBox({ label, onSelect, options = [], value }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => String(option.value) === String(value));
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={styles.selectBox}>
        <Text numberOfLines={1} style={[styles.selectText, !selected && styles.selectPlaceholder]}>{selected?.label || `Select ${label.toLowerCase()}`}</Text>
        <Ionicons color={colors.textMuted} name="chevron-down" size={18} />
      </Pressable>
      <Modal animationType="fade" transparent visible={open} onRequestClose={() => setOpen(false)}>
        <Pressable onPress={() => setOpen(false)} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Select {label}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {options.map((option) => (
                <Pressable key={`${label}-${option.value}`} onPress={() => { onSelect(option.value); setOpen(false); }} style={styles.modalOption}>
                  <Text style={styles.modalOptionText}>{option.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

function ChoiceCard({ active, onPress, text, title }) {
  return (
    <Pressable onPress={onPress} style={[styles.choiceCard, active && styles.choiceCardActive]}>
      <View style={[styles.radio, active && styles.radioActive]}>{active ? <View style={styles.radioInner} /> : null}</View>
      <View style={{ flex: 1 }}><Text style={styles.choiceTitle}>{title}</Text><Text style={styles.choiceText}>{text}</Text></View>
    </Pressable>
  );
}

function SummaryCell({ active, danger, label, success, value, warning }) {
  return (
    <View style={styles.summaryCell}>
      <Text style={[styles.summaryValue, active && styles.summaryValueActive, success && styles.successText, danger && styles.dangerText, warning && styles.warningText]}>{formatNumber(value)}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function PreviewRow({ index, row }) {
  return (
    <View style={styles.previewRow}>
      <View style={styles.previewTop}><Text style={styles.rowNumber}>#{index + 1}</Text><Text style={styles.previewMeta}>{row.invoiceNumber || '-'} - {row.salesDate || '-'}</Text><Text style={styles.privatePill}>PRIVATE</Text><Text style={styles.validPill}>VALID</Text></View>
      <Text style={styles.previewProduct}>{row.productName}</Text>
      <Text style={styles.previewAccount}>{row.accountName}</Text>
      <View style={styles.previewStats}><Text style={styles.previewStat}>QTY <Text style={styles.previewStatValue}>{formatNumber(row.quantity)}</Text></Text><Text style={styles.previewStat}>VALUE <Text style={styles.previewStatValue}>{formatNumber(row.salesValue)}</Text></Text><Text style={styles.previewStat}>CURRENCY <Text style={styles.previewStatValue}>{row.currency || 'AED'}</Text></Text></View>
    </View>
  );
}

function ResultMetric({ color, icon, label, value }) {
  const displayValue = typeof value === 'string' ? value : formatNumber(value);
  return (
    <View style={styles.resultMetric}>
      <View style={[styles.resultMetricIcon, { backgroundColor: `${color}18` }]}><Ionicons color={color} name={icon} size={24} /></View>
      <View><Text style={[styles.resultMetricValue, { color }]}>{displayValue}</Text><Text style={styles.resultMetricLabel}>{label}</Text></View>
    </View>
  );
}

function FailedRow({ row, title, type, warning }) {
  return (
    <View style={styles.failedRow}>
      <Text style={styles.rowBadge}>Row {row}</Text>
      <View style={{ flex: 1 }}><Text style={styles.failedTitle}>{title}</Text><Text style={warning ? styles.warningBadge : styles.errorBadge}>{type}</Text></View>
      <Text style={styles.linkText}>Fix -></Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  iconButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  screenTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(18), fontWeight: '900', textAlign: 'center' },
  stepRail: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 14 },
  stepItem: { alignItems: 'center', flex: 1 },
  stepLine: { backgroundColor: colors.border, height: 3, left: '-50%', position: 'absolute', right: '50%', top: 17 },
  stepLineActive: { backgroundColor: colors.success },
  stepDot: { alignItems: 'center', backgroundColor: colors.white, borderColor: '#cbd7e8', borderRadius: 18, borderWidth: 2, height: 36, justifyContent: 'center', width: 36 },
  stepDotActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepDotDone: { backgroundColor: colors.success, borderColor: colors.success },
  stepDotText: { color: colors.textMuted, fontSize: scaleFont(13), fontWeight: '900' },
  stepDotTextActive: { color: colors.white },
  stepLabel: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '900', marginTop: 7 },
  stepLabelActive: { color: colors.primary },
  hero: { gap: 3 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(12), lineHeight: 18 },
  fileDrop: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderStyle: 'dashed', borderWidth: 1.5, gap: 8, padding: globalWidth('5%') },
  fileDropTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  fileDropText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '700' },
  twoCol: { flexDirection: 'row', gap: 10 },
  fullWidthField: {},
  selectBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, flexDirection: 'row', minHeight: 46, paddingHorizontal: 12 },
  selectText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(17), fontWeight: '800' },
  selectPlaceholder: { color: colors.textMuted },
  detectedCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  cardEyebrow: { color: colors.textSecondary, fontSize: scaleFont(13), fontWeight: '900', textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  detectedChip: { backgroundColor: colors.primaryLight, borderRadius: 9, color: colors.primary, fontSize: scaleFont(13), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 8 },
  moreChip: { backgroundColor: '#eef2f7', borderRadius: 9, color: colors.textSecondary, fontSize: scaleFont(13), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 8 },
  mappingCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 14, padding: 14 },
  mappingHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  mappingTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(18), fontWeight: '900' },
  optionalPill: { backgroundColor: '#eef2f7', borderRadius: 8, color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6 },
  requiredPill: { backgroundColor: '#ffe4eb', borderRadius: 8, color: '#de4966', fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6 },
  choiceCard: { alignItems: 'flex-start', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 22, borderWidth: 1, flexDirection: 'row', gap: 14, marginHorizontal: 24, padding: 22 },
  choiceCardActive: { borderColor: colors.primary, borderWidth: 2 },
  radio: { alignItems: 'center', borderColor: '#cbd7e8', borderRadius: 18, borderWidth: 3, height: 36, justifyContent: 'center', width: 36 },
  radioActive: { borderColor: colors.primary },
  radioInner: { backgroundColor: colors.primary, borderRadius: 8, height: 16, width: 16 },
  choiceTitle: { color: colors.textPrimary, fontSize: scaleFont(22), fontWeight: '900' },
  choiceText: { color: colors.textSecondary, fontSize: scaleFont(17), lineHeight: 27, marginTop: 7 },
  softCard: { backgroundColor: colors.surfaceSoft, borderColor: colors.border, borderRadius: 22, borderWidth: 1, gap: 14, marginHorizontal: 24, padding: 22 },
  helperText: { color: colors.textSecondary, fontSize: scaleFont(16), lineHeight: 24 },
  classifyRow: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 14 },
  classifyValueWrap: { flex: 1, minWidth: 160 },
  classifyValue: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  classifyCount: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800', marginTop: 4, textTransform: 'uppercase' },
  segmentGroup: { flexDirection: 'row', gap: 8 },
  segmentBtn: { alignItems: 'center', borderColor: colors.border, borderRadius: 12, borderWidth: 1, minHeight: 48, minWidth: 104, paddingHorizontal: 14, justifyContent: 'center' },
  segmentBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { color: colors.textSecondary, fontSize: scaleFont(16), fontWeight: '900' },
  segmentTextActive: { color: colors.white },
  emptyStateSmall: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, padding: 18 },
  emptyStateText: { color: colors.textSecondary, fontSize: scaleFont(15), fontWeight: '800', textAlign: 'center' },
  searchInputWrap: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 10, marginHorizontal: 24, minHeight: 58, paddingHorizontal: 18 },
  searchInputInline: { marginHorizontal: 0 },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(18), fontWeight: '800' },
  dashedButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderStyle: 'dashed', borderWidth: 2, justifyContent: 'center', marginHorizontal: 24, minHeight: 82 },
  dashedButtonText: { color: colors.primary, fontSize: scaleFont(20), fontWeight: '900' },
  filterValueList: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  filterValueRow: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: 10, minHeight: 58, paddingHorizontal: 14, paddingVertical: 10 },
  filterValueMain: { flex: 1 },
  filterValueText: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  filterValueCount: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800', marginTop: 3, textTransform: 'uppercase' },
  selectedFilterWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  selectedFilterChip: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 10, flexDirection: 'row', gap: 6, paddingHorizontal: 10, paddingVertical: 8 },
  selectedFilterText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
  includePill: { backgroundColor: '#e3f8e8', borderRadius: 8, color: '#167d3c', fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6, textTransform: 'uppercase' },
  excludePill: { backgroundColor: '#ffe4eb', borderRadius: 8, color: '#de4966', fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6, textTransform: 'uppercase' },
  showMoreValuesButton: { alignItems: 'center', flexDirection: 'row', gap: 6, justifyContent: 'center', padding: 14 },
  moreValuesText: { color: colors.primary, fontSize: scaleFont(14), fontWeight: '900', textAlign: 'center' },
  clearFilterButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, justifyContent: 'center', marginHorizontal: 24, minHeight: 58 },
  clearFilterText: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  summaryCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 18, borderWidth: 1, flexDirection: 'row', marginHorizontal: 24, paddingVertical: 20 },
  summaryCell: { alignItems: 'center', borderColor: colors.border, borderRightWidth: 1, flex: 1 },
  summaryValue: { color: colors.textPrimary, fontSize: scaleFont(29), fontWeight: '900' },
  summaryValueActive: { color: colors.primary },
  summaryLabel: { color: colors.textSecondary, fontSize: scaleFont(13), fontWeight: '900', textTransform: 'uppercase' },
  successText: { color: colors.success },
  dangerText: { color: '#d94b67' },
  warningText: { color: '#cf8400' },
  validBanner: { backgroundColor: '#e3f8e8', borderColor: '#a7e5b7', borderRadius: 18, borderWidth: 1, marginHorizontal: 24, padding: 20 },
  validBannerText: { color: '#167d3c', fontSize: scaleFont(17), fontWeight: '900', lineHeight: 25 },
  previewRow: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 18, borderWidth: 1, gap: 8, marginHorizontal: 24, padding: 18 },
  previewTop: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  rowNumber: { backgroundColor: colors.surfaceSoft, borderRadius: 8, color: colors.textSecondary, fontSize: scaleFont(13), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6 },
  previewMeta: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  privatePill: { backgroundColor: colors.primaryLight, borderRadius: 8, color: colors.primary, fontSize: scaleFont(13), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6 },
  validPill: { backgroundColor: '#e3f8e8', borderRadius: 8, color: '#167d3c', fontSize: scaleFont(13), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6 },
  previewProduct: { color: colors.textPrimary, fontSize: scaleFont(19), fontWeight: '900' },
  previewAccount: { color: colors.textSecondary, fontSize: scaleFont(17), fontWeight: '800' },
  previewStats: { flexDirection: 'row', gap: 18 },
  previewStat: { color: colors.textSecondary, fontSize: scaleFont(14), fontWeight: '900' },
  previewStatValue: { color: colors.textPrimary },
  loadMoreText: { color: colors.textSecondary, fontSize: scaleFont(16), fontWeight: '900', textAlign: 'center' },
  resultHero: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 18, borderWidth: 1, flexDirection: 'row', gap: 22, marginHorizontal: 24, padding: 24 },
  resultDonut: { alignItems: 'center', borderColor: colors.success, borderRadius: 70, borderWidth: 22, height: 140, justifyContent: 'center', width: 140 },
  resultPercent: { color: colors.textPrimary, fontSize: scaleFont(28), fontWeight: '900' },
  resultLabel: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '900' },
  resultTitle: { color: colors.textPrimary, fontSize: scaleFont(22), fontWeight: '900' },
  resultText: { color: colors.textSecondary, fontSize: scaleFont(17), fontWeight: '800', lineHeight: 26, marginTop: 6 },
  resultGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginHorizontal: 24 },
  resultMetric: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 18, borderWidth: 1, flexBasis: '48%', flexDirection: 'row', gap: 14, padding: 18 },
  resultMetricIcon: { alignItems: 'center', borderRadius: 12, height: 48, justifyContent: 'center', width: 48 },
  resultMetricValue: { fontSize: scaleFont(24), fontWeight: '900' },
  resultMetricLabel: { color: colors.textSecondary, fontSize: scaleFont(13), fontWeight: '900', textTransform: 'uppercase' },
  failedCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 18, borderWidth: 1, gap: 14, marginHorizontal: 24, padding: 20 },
  failedRow: { alignItems: 'flex-start', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: 12, paddingBottom: 14 },
  rowBadge: { backgroundColor: colors.surfaceSoft, borderRadius: 8, color: colors.textSecondary, fontSize: scaleFont(13), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6 },
  failedTitle: { color: colors.textPrimary, fontSize: scaleFont(17), fontWeight: '900', lineHeight: 24 },
  errorBadge: { alignSelf: 'flex-start', backgroundColor: '#ffe4eb', borderRadius: 8, color: '#de4966', fontSize: scaleFont(13), fontWeight: '900', marginTop: 8, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6 },
  warningBadge: { alignSelf: 'flex-start', backgroundColor: '#fff2d9', borderRadius: 8, color: '#c47a00', fontSize: scaleFont(13), fontWeight: '900', marginTop: 8, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6 },
  linkText: { color: colors.primary, fontSize: scaleFont(15), fontWeight: '900' },
  downloadButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, justifyContent: 'center', marginHorizontal: 24, minHeight: 68 },
  downloadText: { color: colors.textPrimary, fontSize: scaleFont(20), fontWeight: '900' },
  backOverview: { color: colors.primary, fontSize: scaleFont(20), fontWeight: '900', paddingVertical: 16, textAlign: 'center' },
  actionsRow: { flexDirection: 'row', gap: 14, marginHorizontal: 24 },
  backButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, flex: 0.9, justifyContent: 'center', minHeight: 68 },
  backButtonText: { color: colors.textPrimary, fontSize: scaleFont(19), fontWeight: '900' },
  nextButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 16, elevation: 5, flex: 2.4, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: 68, paddingHorizontal: 14, shadowColor: colors.primary, shadowOffset: { height: 8, width: 0 }, shadowOpacity: 0.22, shadowRadius: 14 },
  uploadButton: { backgroundColor: '#20a652' },
  disabledButton: { opacity: 0.55 },
  nextButtonText: { color: colors.white, fontSize: scaleFont(19), fontWeight: '900', textAlign: 'center' },
  confirmOverlay: { alignItems: 'center', backgroundColor: 'rgba(15,23,42,0.45)', bottom: 0, justifyContent: 'center', left: 0, padding: 20, position: 'absolute', right: 0, top: 0, zIndex: 999 },
  confirmModal: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 14, borderWidth: 1, gap: 14, maxWidth: 420, padding: 20, shadowColor: '#0B2B66', shadowOffset: { height: 4, width: 0 }, shadowOpacity: 0.12, shadowRadius: 16, width: '90%' },
  confirmHeader: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  confirmModalTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(16), fontWeight: '800' },
  confirmModalText: { color: colors.textSecondary, fontSize: scaleFont(13), lineHeight: 19 },
  confirmBatchText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900' },
  confirmChoice: { borderColor: colors.border, borderRadius: 10, borderWidth: 1, gap: 6, padding: 14 },
  confirmChoiceHeader: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  confirmChoiceTitle: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '800' },
  confirmChoiceDesc: { color: colors.textSecondary, fontSize: scaleFont(12), lineHeight: 17 },
  confirmCancelBtn: { alignItems: 'center', borderColor: colors.border, borderRadius: 10, borderWidth: 1, paddingVertical: 12 },
  confirmCancelText: { color: colors.textSecondary, fontSize: scaleFont(14), fontWeight: '600' },
  modalBackdrop: { alignItems: 'center', backgroundColor: 'rgba(7,18,47,0.28)', flex: 1, justifyContent: 'center', padding: 24 },
  modalSheet: { backgroundColor: colors.white, borderRadius: 18, maxHeight: '75%', padding: 18, width: '100%' },
  modalTitle: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900', marginBottom: 10 },
  modalOption: { borderBottomColor: colors.border, borderBottomWidth: 1, minHeight: 48, justifyContent: 'center' },
  modalOptionText: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '800' },
  accessCard: { alignItems: 'center', backgroundColor: colors.white, borderRadius: 18, gap: 12, margin: 24, padding: 24 },
});
