import { useCallback, useEffect, useMemo, useState } from "react";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  Alert,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors } from "../../constants/colors";
import { scaleFont } from "../../constants/globalWidth";
import { getDisplayName, getProfileInitials, getProfilePicture } from "../../constants/profile";
import { canManageStructure } from "../../constants/roles";
import { navigateBack } from "../../navigation/navigationUtils";
import {
  closeMedicalRepProductAssignments,
  createMedicalRepProductAssignment,
  getMedicalRepProductAssignments,
  updateMedicalRepProductAssignment,
} from "../../store/medicalRepProductAssignments/medicalRepProductAssignmentActions";
import { listProducts } from "../../store/products/productActions";
import { asProductList, getProductId, getProductName, getProductNickname } from "../products/productUtils";
import { formatDate } from "./teamUtils";

const managerTabs = ["Overview", "Products"];
const readonlyTabs = ["Overview"];

export default function TeamMemberDetailScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManageAssignments = canManageStructure(userDetails?.user);
  const visibleTabs = canManageAssignments ? managerTabs : readonlyTabs;
  const member = route?.params?.member || {};
  const teamId = route?.params?.teamId;
  const routeManagerName = route?.params?.managerName;
  const routeTeamName = route?.params?.teamName;
  const medicalRepId = getMemberId(member);
  const [activeTab, setActiveTab] = useState("Overview");
  const [assignments, setAssignments] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [openForm, setOpenForm] = useState(false);
  const [openProductPicker, setOpenProductPicker] = useState(false);
  const [editingAssignmentId, setEditingAssignmentId] = useState("");
  const [activeDateField, setActiveDateField] = useState("");
  const [draft, setDraft] = useState(emptyAssignmentDraft());
  const active = isMemberActive(member);
  const phone = getMemberPhone(member);

  useEffect(() => {
    if (!visibleTabs.includes(activeTab)) {
      setActiveTab(visibleTabs[0]);
    }
  }, [activeTab, visibleTabs]);

  const loadAssignments = useCallback(async () => {
    if (!token || !medicalRepId) return;

    try {
      setLoading(true);
      const [assignmentsResult, productsResult] = await Promise.all([
        getMedicalRepProductAssignments(token, medicalRepId, { year: new Date().getFullYear() }).catch((error) => ({ error })),
        listProducts(token, { page: 1, limit: 500, status: "active" }).catch(() => null),
      ]);

      if (assignmentsResult?.error) {
        Alert.alert("Product assignments failed", assignmentsResult.error.message);
        setAssignments([]);
      } else {
        setAssignments(asAssignmentList(assignmentsResult));
      }
      setProducts(asProductList(productsResult));
    } finally {
      setLoading(false);
    }
  }, [medicalRepId, token]);

  useEffect(() => {
    if (activeTab === "Products") {
      loadAssignments();
    }
  }, [activeTab, loadAssignments]);

  const startAssign = () => {
    setEditingAssignmentId("");
    setDraft(emptyAssignmentDraft());
    setOpenForm(true);
    setOpenProductPicker(false);
    setActiveDateField("");
  };

  const editAssignment = (assignment) => {
    setEditingAssignmentId(getAssignmentId(assignment));
    setDraft({
      endDate: getAssignmentEndDate(assignment),
      notes: assignment.notes || "",
      productPercentages: { [getAssignmentProductId(assignment)]: String(getAssignmentPercentage(assignment)) },
      productIds: [getAssignmentProductId(assignment)].filter(Boolean),
      startDate: getAssignmentStartDate(assignment),
    });
    setOpenForm(true);
    setOpenProductPicker(false);
    setActiveDateField("");
  };

  const cancelForm = () => {
    setOpenForm(false);
    setOpenProductPicker(false);
    setEditingAssignmentId("");
    setActiveDateField("");
    setDraft(emptyAssignmentDraft());
  };

  const saveAssignment = async () => {
    const selectedProductIds = Array.from(new Set(draft.productIds.filter(Boolean)));
    if (!selectedProductIds.length) {
      Alert.alert("Missing product", "Select at least one product to assign.");
      return;
    }
    if (!draft.startDate) {
      Alert.alert("Missing start date", "Enter the assignment start date.");
      return;
    }
    if (!draft.endDate) {
      Alert.alert("Missing end date", "Enter the assignment end date.");
      return;
    }
    if (draft.endDate && new Date(draft.endDate).getTime() < new Date(draft.startDate).getTime()) {
      Alert.alert("Invalid dates", "End date cannot be before start date.");
      return;
    }
    for (const productId of selectedProductIds) {
      const percentage = Number(draft.productPercentages?.[productId] || 0);
      if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
        Alert.alert("Invalid accountability", "Accountability percentage must be between 0 and 100.");
        return;
      }
    }

    try {
      setUpdating(true);
      if (editingAssignmentId) {
        const productId = selectedProductIds[0];
        await updateMedicalRepProductAssignment(token, editingAssignmentId, {
          startDate: draft.startDate,
          endDate: draft.endDate,
          accountabilityPercentage: Number(draft.productPercentages?.[productId] || 0),
          notes: draft.notes.trim(),
        });
      } else {
        await createMedicalRepProductAssignment(token, {
          medicalRepId,
          products: selectedProductIds.map((productId) => ({
            productId,
            percentage: Number(draft.productPercentages?.[productId] || 0),
          })),
          startDate: draft.startDate,
          endDate: draft.endDate,
          notes: draft.notes.trim(),
        });
      }

      cancelForm();
      await loadAssignments();
    } catch (error) {
      Alert.alert(editingAssignmentId ? "Update failed" : "Assignment failed", error.message);
    } finally {
      setUpdating(false);
    }
  };

  const handleDateChange = (_event, selectedDate) => {
    const field = activeDateField;
    setActiveDateField("");
    if (!field || !selectedDate) return;
    setDraft((current) => ({ ...current, [field]: toDatePayload(selectedDate) }));
  };

  const closeAssignments = () => {
    Alert.alert("Close Product Assignments", `Close all active product assignments for ${getDisplayName(member, "Representative")}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Close",
        style: "destructive",
        onPress: async () => {
          try {
            setUpdating(true);
            await closeMedicalRepProductAssignments(token, medicalRepId, { closedAt: todayPayload() });
            await loadAssignments();
            Alert.alert("Assignments closed");
          } catch (error) {
            Alert.alert("Close failed", error.message);
          } finally {
            setUpdating(false);
          }
        },
      },
    ]);
  };

  const callMember = () => {
    const dialNumber = toDialNumber(phone);
    if (dialNumber) {
      Linking.openURL(`tel:${dialNumber}`);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAssignments} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, "TeamDetail", { teamId })} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text style={styles.title}>Rep Detail</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.heroCard}>
          {getProfilePicture(member) ? (
            <Image source={{ uri: getProfilePicture(member) }} style={styles.avatar} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getProfileInitials(member)}</Text>
            </View>
          )}
          <View style={styles.heroCopy}>
            <View style={styles.heroTop}>
              <Text style={styles.memberName}>{getDisplayName(member, "Representative")}</Text>
              <Text style={active ? styles.activePill : styles.inactivePill}>{active ? "Active" : "Inactive"}</Text>
            </View>
            <Text style={styles.memberMeta}>{member.email || member.appId || "Medical Representative"}</Text>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {visibleTabs.map((tab) => (
            <Pressable key={tab} onPress={() => setActiveTab(tab)} style={styles.tab}>
              <Text style={activeTab === tab ? styles.activeTabText : styles.tabText}>{tab}</Text>
              {activeTab === tab ? <View style={styles.tabUnderline} /> : null}
            </Pressable>
          ))}
        </ScrollView>

        {activeTab === "Overview" ? (
          <View style={styles.panel}>
            <InfoLine label="Name" value={getDisplayName(member, "Representative")} />
            <InfoLine label="Email" value={member.email || "-"} />
            <InfoLine isLink={phone !== "-"} label="Phone" onPress={phone !== "-" ? callMember : null} value={phone} />
            <InfoLine label="App ID" value={member.appId || member.repAppId || "-"} />
            <InfoLine label="Position" value={getMemberPosition(member)} />
            <InfoLine label="Status" value={active ? "Active" : "Inactive"} />
            <InfoLine label="Team" value={getMemberTeamName(member, routeTeamName)} />
            <InfoLine label="Line" value={getMemberLineName(member)} />
            <InfoLine label="Manager" value={getMemberManagerName(member, routeManagerName)} />
            <InfoLine label="Territory" value={member.territory || "-"} />
            <InfoLine label="Area" value={member.area || member.region || "-"} />
            <InfoLine label="Joined" value={formatDate(member.joinedAt || member.joinDate || member.createdAt)} />
            <InfoLine label="Employment Start" value={formatDate(member.employmentStartDate || member.startDate)} />
            <InfoLine label="Notes" value={member.notes || "-"} />
          </View>
        ) : (
          <ProductsTab
            assignments={assignments}
            canManage={canManageAssignments}
            draft={draft}
            editingAssignmentId={editingAssignmentId}
            loading={loading}
            memberActive={active}
            onCancel={cancelForm}
            onCloseAssignments={closeAssignments}
            onEdit={editAssignment}
            onOpenPicker={() => setOpenProductPicker((current) => !current)}
            onOpenDatePicker={setActiveDateField}
            onSave={saveAssignment}
            onStartAssign={startAssign}
            openForm={openForm}
            openProductPicker={openProductPicker}
            products={products}
            setDraft={setDraft}
            updating={updating}
          />
        )}
        {activeDateField ? (
          <DateTimePicker
            mode="date"
            onChange={handleDateChange}
            value={parseDateValue(draft[activeDateField])}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ProductsTab({
  assignments,
  canManage,
  draft,
  editingAssignmentId,
  loading,
  memberActive,
  onCancel,
  onCloseAssignments,
  onEdit,
  onOpenDatePicker,
  onOpenPicker,
  onSave,
  onStartAssign,
  openForm,
  openProductPicker,
  products,
  setDraft,
  updating,
}) {
  const selectedProductIds = draft.productIds || [];
  const sortedProducts = useMemo(() => sortProductsByName(products), [products]);
  const sortedAssignments = useMemo(() => sortAssignmentsByProductName(assignments), [assignments]);
  const selectedProducts = sortedProducts.filter((product) => selectedProductIds.includes(getProductId(product)));
  const selectedProduct = selectedProducts[0];

  return (
    <>
      <View style={styles.panel}>
        <View style={styles.productsHeader}>
          <View style={styles.productsHeaderCopy}>
            <Text style={styles.sectionTitle}>Product Assignments ({new Date().getFullYear()})</Text>
            <Text style={styles.productsSubtitle}>All product assignments for this representative this year</Text>
          </View>
          {canManage ? (
            <Pressable
              disabled={updating}
              hitSlop={8}
              onPress={onStartAssign}
              style={[styles.assignButton, updating && styles.disabledButton]}
            >
              <Ionicons color={colors.white} name="add" size={17} />
              <Text style={styles.assignButtonText}>Assign Products</Text>
            </Pressable>
          ) : null}
        </View>

        {openForm ? (
          <View style={styles.assignmentForm}>
          <Text style={styles.sectionTitle}>{editingAssignmentId ? "Edit Product Assignment" : "Assign Product"}</Text>
          <View style={styles.inputGroup}>
            <Text style={styles.formLabel}>Product</Text>
            <Pressable
              disabled={Boolean(editingAssignmentId)}
              onPress={onOpenPicker}
              style={[styles.productPicker, editingAssignmentId && styles.productPickerDisabled]}
            >
              <View style={styles.productPickerCopy}>
                <Text numberOfLines={1} style={styles.productPickerTitle}>
                  {selectedProducts.length
                    ? selectedProducts.map((product) => getProductName(product)).join(", ")
                    : "Select products"}
                </Text>
                <Text numberOfLines={1} style={styles.productPickerMeta}>
                  {editingAssignmentId
                    ? selectedProduct ? getProductNickname(selectedProduct) : "Assigned product"
                    : selectedProducts.length ? `${selectedProducts.length} selected` : "Choose one or more active products"}
                </Text>
              </View>
              {!editingAssignmentId ? <Ionicons color={colors.textPrimary} name={openProductPicker ? "chevron-up" : "chevron-down"} size={18} /> : null}
            </Pressable>
            {openProductPicker ? (
              <View style={styles.productOptions}>
                {sortedProducts.map((product) => (
                  <Pressable
                    key={getProductId(product)}
                    onPress={() => {
                      const productId = getProductId(product);
                      setDraft((current) => {
                        const currentIds = current.productIds || [];
                        const exists = currentIds.includes(productId);
                        return {
                          ...current,
                          productIds: exists
                            ? currentIds.filter((id) => id !== productId)
                            : [...currentIds, productId],
                          productPercentages: exists
                            ? Object.fromEntries(Object.entries(current.productPercentages || {}).filter(([id]) => id !== productId))
                            : { ...(current.productPercentages || {}), [productId]: current.productPercentages?.[productId] || "100" },
                        };
                      });
                    }}
                    style={[styles.productOption, selectedProductIds.includes(getProductId(product)) && styles.productOptionSelected]}
                  >
                    <View style={styles.productOptionRow}>
                      <View style={styles.productOptionCopy}>
                        <Text style={styles.productOptionTitle}>{getProductName(product)}</Text>
                        <Text style={styles.productOptionMeta}>{getProductNickname(product)}</Text>
                      </View>
                      {selectedProductIds.includes(getProductId(product)) ? (
                        <Ionicons color={colors.primary} name="checkmark-circle" size={20} />
                      ) : (
                        <Ionicons color={colors.textMuted} name="ellipse-outline" size={20} />
                      )}
                    </View>
                  </Pressable>
                ))}
                <Pressable onPress={onOpenPicker} style={styles.productPickerDone}>
                  <Text style={styles.productPickerDoneText}>Done</Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {selectedProducts.map((product) => {
            const productId = getProductId(product);
            return (
              <View key={productId} style={styles.inputGroup}>
                <Text style={styles.formLabel}>{getProductName(product)} Accountability %</Text>
                <TextInput
                  keyboardType="numeric"
                  onChangeText={(percentage) => setDraft((current) => ({
                    ...current,
                    productPercentages: {
                      ...(current.productPercentages || {}),
                      [productId]: percentage.replace(/[^0-9.]/g, ""),
                    },
                  }))}
                  placeholder="100"
                  placeholderTextColor={colors.textMuted}
                  style={styles.percentageInput}
                  value={draft.productPercentages?.[productId] || ""}
                />
              </View>
            );
          })}

          <View style={styles.dateEditRow}>
            <DateField label="Start Date" onPress={() => onOpenDatePicker("startDate")} value={draft.startDate} />
            <DateField label="End Date" onPress={() => onOpenDatePicker("endDate")} value={draft.endDate} />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.formLabel}>Notes</Text>
            <TextInput
              multiline
              onChangeText={(notes) => setDraft((current) => ({ ...current, notes }))}
              placeholder="Assignment notes"
              placeholderTextColor={colors.textMuted}
              style={styles.notesInput}
              value={draft.notes}
            />
          </View>
          <View style={styles.formActions}>
            <Pressable disabled={updating} onPress={onCancel} style={styles.cancelButton}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
            <Pressable disabled={updating} onPress={onSave} style={styles.saveButton}>
              <Text style={styles.saveButtonText}>{updating ? "Saving..." : "Save Assignment"}</Text>
            </Pressable>
          </View>
          </View>
        ) : null}

        {loading ? <Text style={styles.emptyText}>Loading active product assignments...</Text> : null}
        {!loading && !assignments.length ? <Text style={styles.emptyText}>No product assignments found for {new Date().getFullYear()}.</Text> : null}
        {sortedAssignments.map((assignment) => (
          <AssignmentCard
            assignment={assignment}
            canManage={canManage}
            key={getAssignmentId(assignment)}
            onEdit={() => onEdit(assignment)}
          />
        ))}
      </View>

      {canManage && !memberActive ? (
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Resigned Representative</Text>
          <Text style={styles.emptyText}>Close all active product assignments when this representative resigns or is inactive.</Text>
          <Pressable disabled={updating} onPress={onCloseAssignments} style={styles.closeAssignmentsButton}>
            <Ionicons color={colors.danger} name="close-circle-outline" size={18} />
            <Text style={styles.closeAssignmentsText}>Close Active Product Assignments</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  );
}

function AssignmentCard({ assignment, canManage, onEdit }) {
  return (
    <View style={styles.assignmentCard}>
      <View style={styles.assignmentTop}>
        <View style={styles.assignmentIcon}>
          <MaterialCommunityIcons color={colors.primary} name="package-variant-closed" size={19} />
        </View>
        <View style={styles.assignmentCopy}>
          <Text style={styles.assignmentTitle}>{getAssignmentProductName(assignment)}</Text>
          <Text style={styles.assignmentMeta}>{getAssignmentProductNickname(assignment)}</Text>
        </View>
        <Text style={styles.activePill}>Active</Text>
      </View>
      <InfoLine label="Start Date" value={formatDate(getAssignmentStartDate(assignment))} />
      <InfoLine label="End Date" value={formatDate(getAssignmentEndDate(assignment))} />
      <InfoLine label="Accountability" value={`${getAssignmentPercentage(assignment)}%`} />
      <InfoLine label="Notes" value={assignment.notes || "-"} />
      {canManage ? (
        <Pressable onPress={onEdit} style={styles.editAssignmentButton}>
          <Ionicons color={colors.primary} name="create-outline" size={16} />
          <Text style={styles.editAssignmentText}>Edit Assignment</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function DateField({ label, onPress, value }) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.formLabel}>{label}</Text>
      <Pressable onPress={onPress} style={styles.dateInput}>
        <Text style={value ? styles.dateInputText : styles.dateInputPlaceholder}>{value || "Select date"}</Text>
        <Ionicons color={colors.textSecondary} name="calendar-outline" size={18} />
      </Pressable>
    </View>
  );
}

function InfoLine({ isLink, label, onPress, value }) {
  const valueNode = (
    <Text style={isLink ? styles.infoValueLink : styles.infoValue}>{value || "-"}</Text>
  );

  return (
    <View style={styles.infoLine}>
      <Text style={styles.smallLabel}>{label}</Text>
      {onPress ? (
        <Pressable hitSlop={8} onPress={onPress}>
          {valueNode}
        </Pressable>
      ) : valueNode}
    </View>
  );
}

function todayPayload() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toDatePayload(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateValue(value) {
  if (!value) return new Date();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function emptyAssignmentDraft() {
  return {
    endDate: "",
    notes: "",
    productPercentages: {},
    productIds: [],
    startDate: todayPayload(),
  };
}

function asAssignmentList(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.assignments)) return result.assignments;
  if (Array.isArray(result?.data?.assignments)) return result.data.assignments;
  if (Array.isArray(result?.medicalRepProductAssignments)) return result.medicalRepProductAssignments;
  return [];
}

function sortProductsByName(items = []) {
  return [...items].sort((left, right) =>
    getProductName(left).localeCompare(getProductName(right), undefined, { sensitivity: "base" }),
  );
}

function sortAssignmentsByProductName(items = []) {
  return [...items].sort((left, right) =>
    getAssignmentProductName(left).localeCompare(getAssignmentProductName(right), undefined, { sensitivity: "base" }),
  );
}

function getMemberId(member = {}) {
  return member._id || member.id || member.userId || member.medicalRepId || "";
}

function isMemberActive(member = {}) {
  const status = String(member.status || member.memberStatus || "").toLowerCase();
  if (status === "resigned" || status === "inactive") return false;
  return member.isActive !== false;
}

function getMemberPhone(member = {}) {
  return member.phone || member.phoneNumber || member.mobile || member.mobileNumber || "-";
}

function toDialNumber(phone = "") {
  const cleaned = String(phone).replace(/[^\d+]/g, "");
  return cleaned && cleaned !== "-" ? cleaned : "";
}

function getMemberPosition(member = {}) {
  return member.position || member.title || member.jobTitle || member.role || "Medical Representative";
}

function getMemberTeamName(member = {}, fallbackName = "") {
  const team = member.team || member.teamId || member.teamInfo;
  if (typeof team === "string") return member.teamName || fallbackName || team;
  return member.teamName || team?.teamName || team?.name || "-";
}

function getMemberLineName(member = {}) {
  const line = member.line || member.lineId || member.lineInfo;
  if (typeof line === "string") return member.lineName || line;
  return member.lineName || line?.lineName || line?.name || "-";
}

function getMemberManagerName(member = {}, fallbackName = "") {
  const manager = member.manager || member.managerId || member.kam;
  if (typeof manager === "string") return member.managerName || fallbackName || manager;
  return member.managerName || manager?.fullName || manager?.displayName || manager?.name || "-";
}

function getAssignmentId(assignment = {}) {
  return assignment._id || assignment.id || assignment.assignmentId || "";
}

function getAssignmentProductId(assignment = {}) {
  const product = assignment.productId || assignment.product;
  return typeof product === "string" ? product : getProductId(product);
}

function getAssignmentProductName(assignment = {}) {
  const fromProductId = assignment.productId && typeof assignment.productId === "object" ? assignment.productId : null;
  return assignment.productName
    || fromProductId?.productName
    || fromProductId?.name
    || assignment.product?.productName
    || assignment.product?.name
    || assignment.productSnapshot?.productName
    || "Product";
}

function getAssignmentProductNickname(assignment = {}) {
  const fromProductId = assignment.productId && typeof assignment.productId === "object" ? assignment.productId : null;
  return assignment.productNickname
    || fromProductId?.productNickname
    || fromProductId?.nickname
    || assignment.product?.productNickname
    || assignment.product?.nickname
    || assignment.productSnapshot?.productNickname
    || "-";
}

function getAssignmentStartDate(assignment = {}) {
  return String(assignment.startDate || assignment.effectiveFrom || "").slice(0, 10);
}

function getAssignmentEndDate(assignment = {}) {
  return String(assignment.endDate || assignment.effectiveTo || "").slice(0, 10);
}

function getAssignmentPercentage(assignment = {}) {
  const percentage = Number(assignment.accountabilityPercentage ?? assignment.percentage ?? 100);
  return Number.isFinite(percentage) ? percentage : 100;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: 14, padding: 16, paddingBottom: 34 },
  header: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  headerIcon: { alignItems: "center", height: 42, justifyContent: "center", width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: "900" },
  heroCard: { alignItems: "center", backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: "row", gap: 12, padding: 12 },
  avatar: { alignItems: "center", backgroundColor: colors.primaryLight, borderRadius: 24, height: 50, justifyContent: "center", overflow: "hidden", width: 50 },
  avatarText: { color: colors.primary, fontSize: scaleFont(16), fontWeight: "900" },
  heroCopy: { flex: 1, gap: 5 },
  heroTop: { alignItems: "center", flexDirection: "row", gap: 8 },
  memberName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(17), fontWeight: "900" },
  memberMeta: { color: colors.textSecondary, fontSize: scaleFont(12) },
  tabs: { gap: 16 },
  tab: { alignItems: "center", flexDirection: "row", gap: 5, minHeight: 32 },
  tabText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: "800" },
  activeTabText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: "900" },
  tabUnderline: { backgroundColor: colors.primary, bottom: -5, height: 2, left: 0, position: "absolute", right: 0 },
  panel: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: "900" },
  infoLine: { gap: 5 },
  smallLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: "800" },
  infoValue: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: "800" },
  infoValueLink: { color: colors.primary, fontSize: scaleFont(13), fontWeight: "900" },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13) },
  activePill: { backgroundColor: "#dff8ec", borderRadius: 6, color: "#087a45", fontSize: scaleFont(11), fontWeight: "900", overflow: "hidden", paddingHorizontal: 8, paddingVertical: 5 },
  inactivePill: { backgroundColor: "#fee2e2", borderRadius: 6, color: colors.danger, fontSize: scaleFont(11), fontWeight: "900", overflow: "hidden", paddingHorizontal: 8, paddingVertical: 5 },
  productsHeader: { alignItems: "center", flexDirection: "row", gap: 8 },
  productsHeaderCopy: { flex: 1 },
  productsSubtitle: { color: colors.textSecondary, fontSize: scaleFont(11), marginTop: 2 },
  assignButton: { alignItems: "center", backgroundColor: colors.primary, borderRadius: 8, flexDirection: "row", gap: 5, minHeight: 38, paddingHorizontal: 10 },
  assignButtonText: { color: colors.white, fontSize: scaleFont(11), fontWeight: "900" },
  assignmentForm: { backgroundColor: colors.backgroundColor, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 12 },
  disabledButton: { opacity: 0.55 },
  assignmentCard: { backgroundColor: colors.backgroundColor, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 9, padding: 12 },
  assignmentTop: { alignItems: "center", flexDirection: "row", gap: 10 },
  assignmentIcon: { alignItems: "center", backgroundColor: colors.primaryLight, borderRadius: 18, height: 36, justifyContent: "center", width: 36 },
  assignmentCopy: { flex: 1, gap: 2 },
  assignmentTitle: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: "900" },
  assignmentMeta: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: "800" },
  editAssignmentButton: { alignItems: "center", alignSelf: "flex-start", backgroundColor: colors.white, borderColor: colors.border, borderRadius: 7, borderWidth: 1, flexDirection: "row", gap: 5, paddingHorizontal: 10, paddingVertical: 7 },
  editAssignmentText: { color: colors.primary, fontSize: scaleFont(11), fontWeight: "900" },
  inputGroup: { flex: 1, gap: 7 },
  formLabel: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: "900" },
  productPicker: { alignItems: "center", backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: "row", minHeight: 42, paddingHorizontal: 12 },
  productPickerDisabled: { opacity: 0.65 },
  productPickerCopy: { flex: 1, gap: 3 },
  productPickerTitle: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: "900" },
  productPickerMeta: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: "800" },
  productOptions: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, overflow: "hidden" },
  productOption: { borderBottomColor: colors.border, borderBottomWidth: 1, gap: 2, padding: 12 },
  productOptionSelected: { backgroundColor: colors.primaryLight },
  productOptionRow: { alignItems: "center", flexDirection: "row", gap: 10 },
  productOptionCopy: { flex: 1, gap: 2 },
  productOptionTitle: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: "900" },
  productOptionMeta: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: "800" },
  productPickerDone: { alignItems: "center", backgroundColor: colors.primary, justifyContent: "center", minHeight: 40 },
  productPickerDoneText: { color: colors.white, fontSize: scaleFont(12), fontWeight: "900" },
  dateEditRow: { flexDirection: "row", gap: 8 },
  dateInput: { alignItems: "center", backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: "row", justifyContent: "space-between", minHeight: 42, paddingHorizontal: 12 },
  dateInputText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: "800" },
  dateInputPlaceholder: { color: colors.textMuted, fontSize: scaleFont(12), fontWeight: "800" },
  notesInput: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(12), minHeight: 82, padding: 10, textAlignVertical: "top" },
  percentageInput: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(12), minHeight: 42, paddingHorizontal: 10 },
  formActions: { flexDirection: "row", gap: 8 },
  cancelButton: { alignItems: "center", backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, justifyContent: "center", minHeight: 42 },
  cancelButtonText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: "900" },
  saveButton: { alignItems: "center", backgroundColor: colors.primary, borderRadius: 8, flex: 1, justifyContent: "center", minHeight: 42 },
  saveButtonText: { color: colors.white, fontSize: scaleFont(12), fontWeight: "900" },
  closeAssignmentsButton: { alignItems: "center", backgroundColor: colors.white, borderColor: colors.danger, borderRadius: 8, borderWidth: 1.3, flexDirection: "row", gap: 7, justifyContent: "center", minHeight: 42 },
  closeAssignmentsText: { color: colors.danger, fontSize: scaleFont(12), fontWeight: "900" },
});
