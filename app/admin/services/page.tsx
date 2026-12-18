"use client";

import { useState, useEffect, useCallback } from "react";
import { ResourcesCard } from "@/components/admin/services/ResourcesCard";
import { ServiceExtrasCard } from "@/components/admin/services/ServiceExtrasCard";
import { HealthQuestionsCard } from "@/components/admin/services/HealthQuestionsCard";
import { FollowUpRuleCard } from "@/components/admin/services/FollowUpRuleCard";
import { MinIntervalSettingsCard } from "@/components/admin/services/MinIntervalSettingsCard";
import { HairLengthSettingsCard } from "@/components/admin/services/HairLengthSettingsCard";
import { motion, AnimatePresence } from "framer-motion";
import {
    Plus, Edit, Trash2, Loader2, Search, X, Check,
    Clock, DollarSign, Eye, EyeOff, Users, Tag,
    ArrowLeft, Save, AlertCircle, ChevronLeft, ChevronRight,
    Sparkles, Scissors, Heart, Droplets, Zap, Info, MapPin
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/contexts/AuthContext";
import { Card, CardBody } from "@nextui-org/card";
import { Input, Textarea } from "@nextui-org/input";
import { Select, SelectItem } from "@nextui-org/select";
import { Switch } from "@nextui-org/switch";
import { Button } from "@nextui-org/button";
import {
    Modal,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    useDisclosure,
} from "@nextui-org/modal";
import { Chip } from "@nextui-org/chip";
import { Spinner } from "@nextui-org/spinner";
import {
    getAdminServices,
    getAdminCategories,
    getEmployeesForAssignment,
    createAdminService,
    updateAdminService,
    deleteAdminService,
    toggleServiceActive,
    createAdminCategory,
    updateAdminCategory,
    deleteAdminCategory,
    bulkAssignServicesToEmployee,
    getTenantDefaultCurrency,
    type AdminService,
    type AdminServiceCategory,
    type EmployeeForAssignment,
    type CreateServiceData,
    type UpdateServiceData,
    type CreateCategoryData,
    type UpdateCategoryData
} from "@/lib/api/admin-services";
import { formatPrice } from "@/lib/utils/currency";
import { getBusinessLocations, type BusinessLocation } from "@/lib/api/locations";
import { useTranslation, fillTemplate } from "@/lib/i18n/LanguageContext";
import type { Translations } from "@/lib/i18n/translations";

const modalClassNames = {
    base: "bg-white border border-[#ECEBF2]/30 shadow-2xl",
    header: "border-b border-[#ECEBF2]/20 bg-gradient-to-r from-[#F6F5FA] to-white",
    footer: "border-t border-[#ECEBF2]/20",
    body: "py-5",
};

const inputClassNames = {
    inputWrapper: "bg-[#F6F5FA] border border-[#ECEBF2]/30 hover:border-[#6355E4] data-[focus=true]:border-[#6355E4]",
};

type ViewMode = "services" | "categories" | "assignments";
type ModalMode = "create" | "edit" | "view" | "create-category" | "edit-category" | "view-category" | null;

const SERVICES_GUIDE_STORAGE_KEY = "admin-services-guide-seen";

function getServicesGuideSteps(t: Translations) {
    const s = t.admin.servicesPage;
    return [
        { title: s.guideStep1Title, description: s.guideStep1Desc },
        { title: s.guideStep2Title, description: s.guideStep2Desc },
        { title: s.guideStep3Title, description: s.guideStep3Desc },
    ];
}

function getCurrencyLabels(t: Translations): Record<string, string> {
    const s = t.admin.servicesPage;
    return {
        EUR: s.currencyLabelEUR,
        USD: s.currencyLabelUSD,
        CHF: s.currencyLabelCHF,
    };
}

const currencySymbols: Record<string, string> = {
    EUR: "€",
    USD: "$",
    CHF: "CHF",
};

// Category icons mapping for visual appeal
const categoryIcons: Record<string, React.ReactNode> = {
    'Gesicht': <Heart className="w-5 h-5" />,
    'Hyaluron': <Droplets className="w-5 h-5" />,
    'Fettwegspritze': <Zap className="w-5 h-5" />,
    'Profhilo': <Sparkles className="w-5 h-5" />,
    'Mesotherapie': <Droplets className="w-5 h-5" />,
    'Skinbooster': <Droplets className="w-5 h-5" />,
    'PRP': <Heart className="w-5 h-5" />,
    'Polynukleotide': <Sparkles className="w-5 h-5" />,
    'Botox': <Zap className="w-5 h-5" />,
    'Infusionstherapie': <Droplets className="w-5 h-5" />,
    'BioPeelX': <Sparkles className="w-5 h-5" />,
    'Radiofrequenz': <Zap className="w-5 h-5" />,
    'Premium Gesichtsbehandlungen': <Sparkles className="w-5 h-5" />,
    'Dermalogica': <Heart className="w-5 h-5" />,
    'Fruchtsäurepeeling': <Sparkles className="w-5 h-5" />,
    'Microneedling DermaPen 4': <Zap className="w-5 h-5" />,
    'HIFU Lifting': <Zap className="w-5 h-5" />,
    'Filler': <Droplets className="w-5 h-5" />,
    'Skin & Biorevitalisierung': <Heart className="w-5 h-5" />,
    'Medizinisches Microneedling Dermapen 4': <Zap className="w-5 h-5" />,
    'HIFU - Ultraschall-Lifting': <Zap className="w-5 h-5" />,
    'Radiofrequenz-Microneedling': <Zap className="w-5 h-5" />,
    'NABEAU Signature': <Sparkles className="w-5 h-5" />,
};

export default function AdminServicesPage() {
    const { isEmployee } = useAuth();
    const { t } = useTranslation();
    const s = t.admin.servicesPage;
    const servicesGuideSteps = getServicesGuideSteps(t);
    const router = useRouter();
    useEffect(() => { if (isEmployee) router.replace('/admin/calendar'); }, [isEmployee, router]);
    const [viewMode, setViewMode] = useState<ViewMode>("services");
    const [services, setServices] = useState<AdminService[]>([]);
    const [categories, setCategories] = useState<AdminServiceCategory[]>([]);
    const [employees, setEmployees] = useState<EmployeeForAssignment[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
    const [showServicesGuide, setShowServicesGuide] = useState(false);
    const [guideStep, setGuideStep] = useState(0);
    const [tenantCurrency, setTenantCurrency] = useState("EUR");
    const [locations, setLocations] = useState<BusinessLocation[]>([]);

    // Pagination
    const [page, setPage] = useState(1);
    const [pageSize] = useState(10);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);

    // Modal state
    const { isOpen, onOpen, onClose } = useDisclosure();
    const { isOpen: isDeleteModalOpen, onOpen: onDeleteModalOpen, onClose: onDeleteModalClose } = useDisclosure();
    const [modalMode, setModalMode] = useState<ModalMode>(null);
    const [modalError, setModalError] = useState<string | null>(null);
    const [selectedItem, setSelectedItem] = useState<AdminService | AdminServiceCategory | null>(null);
    const [selectedEmployee, setSelectedEmployee] = useState<EmployeeForAssignment | null>(null);
    const [selectedServices, setSelectedServices] = useState<Set<string>>(new Set());


    // Form state for service - change from employeeId to employeeIds array
    const [serviceForm, setServiceForm] = useState<Partial<CreateServiceData>>({
        name: "",
        description: "",
        durationMinutes: 30,
        bufferTimeMinutes: 0,
        price: 0,
        displayOrder: 0,
        categoryId: "",
        employeeIds: [],
    });

    // Form state for category
    const [categoryForm, setCategoryForm] = useState<Partial<CreateCategoryData>>({
        name: "",
        description: "",
        displayOrder: 0,
    });

    useEffect(() => {
        getTenantDefaultCurrency()
            .then((currency) => {
                setTenantCurrency(currency);
                setServiceForm((prev) => ({ ...prev, currency: prev.currency || currency }));
            })
            .catch(() => {
                setTenantCurrency("EUR");
                setServiceForm((prev) => ({ ...prev, currency: prev.currency || "EUR" }));
            });
        getBusinessLocations()
            .then((items) => {
                setLocations(items.filter((location) => location.isActive));
                const defaultLocation = items.find((location) => location.isDefault);
                if (defaultLocation) {
                    setServiceForm((prev) => ({
                        ...prev,
                        locationId: prev.locationId || defaultLocation.id,
                        currency: defaultLocation.currency,
                    }));
                }
            })
            .catch(() => setLocations([]));
    }, []);

    // Raw, unfiltered data for the current view mode — fetched once per view-mode change, not
    // on every keystroke. Filtering/pagination below runs over this locally (no network call),
    // which is also what lets search react to every keystroke instead of needing Enter.
    const [allServices, setAllServices] = useState<AdminService[]>([]);
    const [allCategories, setAllCategories] = useState<AdminServiceCategory[]>([]);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            let servicesData: AdminService[] = [];
            let categoriesData: AdminServiceCategory[] = [];
            let employeesData: EmployeeForAssignment[] = [];

            if (viewMode === "services") {
                [servicesData, categoriesData] = await Promise.all([
                    getAdminServices(),
                    getAdminCategories(),
                ]);
            } else if (viewMode === "categories") {
                categoriesData = await getAdminCategories();
                servicesData = categoriesData.flatMap((category) => category.services);
            } else {
                [servicesData, categoriesData, employeesData] = await Promise.all([
                    getAdminServices(),
                    getAdminCategories(),
                    getEmployeesForAssignment(),
                ]);
                setEmployees(employeesData);
            }

            if (servicesData.length === 0 && categoriesData.length === 0) {
                const guideSeen = window.localStorage.getItem(SERVICES_GUIDE_STORAGE_KEY);
                if (!guideSeen) {
                    setGuideStep(0);
                    setShowServicesGuide(true);
                    window.localStorage.setItem(SERVICES_GUIDE_STORAGE_KEY, "true");
                }
            }

            setAllServices(servicesData);
            setAllCategories(categoriesData);
        } catch (err: any) {
            setError(err.message || s.loadError);
        } finally {
            setLoading(false);
        }
    }, [viewMode, s.loadError]);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    // Filter + paginate the already-fetched data for the current view mode. Runs synchronously
    // on every searchTerm/page change, so search no longer needs Enter or a round-trip.
    useEffect(() => {
        let filteredServices = allServices;
        let filteredCategories = allCategories;

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filteredServices = allServices.filter(sv =>
                sv.name.toLowerCase().includes(term) ||
                sv.categoryName.toLowerCase().includes(term) ||
                sv.assignedEmployees?.some(emp => emp.name.toLowerCase().includes(term))
            );
            filteredCategories = allCategories.filter(c =>
                c.name.toLowerCase().includes(term) ||
                (c.description?.toLowerCase().includes(term))
            );
        }

        if (viewMode === "services") {
            setTotalCount(filteredServices.length);
            setTotalPages(Math.max(1, Math.ceil(filteredServices.length / pageSize)));
            const start = (page - 1) * pageSize;
            setServices(filteredServices.slice(start, start + pageSize));
            setCategories(allCategories); // Keep full categories for modals
        } else if (viewMode === "categories") {
            setTotalCount(filteredCategories.length);
            setTotalPages(Math.max(1, Math.ceil(filteredCategories.length / pageSize)));
            const start = (page - 1) * pageSize;
            setCategories(filteredCategories.slice(start, start + pageSize));
            setServices(allServices); // Derived from categories for category detail modals
        } else {
            setServices(allServices);
            setCategories(allCategories);
        }
    }, [allServices, allCategories, searchTerm, page, pageSize, viewMode]);

    // Searching from something other than page 1 would otherwise show a stale/empty page
    // until the admin manually paged back to 1.
    useEffect(() => {
        setPage(1);
    }, [searchTerm]);

    const handleSearchKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") {
            setPage(1);
        }
    };

    const openServicesGuide = () => {
        setGuideStep(0);
        setShowServicesGuide(true);
    };

    const closeServicesGuide = () => {
        setShowServicesGuide(false);
    };

    const handleCreateService = async () => {
        try {
            if (!serviceForm.name || !serviceForm.categoryId || !serviceForm.currency) {
                setModalError(t.booking.errorFillAllRequired);
                return;
            }
            setSubmitting(true);
            setModalError(null);
            const newService = await createAdminService({
                name: serviceForm.name,
                description: serviceForm.description || null,
                durationMinutes: serviceForm.durationMinutes!,
                bufferTimeMinutes: serviceForm.bufferTimeMinutes ?? 0,
                price: serviceForm.price!,
                currency: tenantCurrency,
                displayOrder: serviceForm.displayOrder!,
                categoryId: serviceForm.categoryId,
                employeeIds: serviceForm.employeeIds || [],
                locationId: serviceForm.locationId || null,
            });
            setServices(prev => [newService, ...prev]);
            handleClose();
        } catch (err: any) {
            setModalError(err.message);
        } finally {
            setSubmitting(false);
        }
    };
    const handleUpdateService = async () => {
        try {
            if (!selectedItem || !('categoryId' in selectedItem)) return;
            setSubmitting(true);
            setModalError(null);
            const updated = await updateAdminService(selectedItem.id, {
                name: serviceForm.name!,
                description: serviceForm.description || null,
                durationMinutes: serviceForm.durationMinutes!,
                bufferTimeMinutes: serviceForm.bufferTimeMinutes ?? 0,
                price: serviceForm.price!,
                currency: tenantCurrency,
                displayOrder: serviceForm.displayOrder!,
                categoryId: serviceForm.categoryId!,
                employeeIds: serviceForm.employeeIds || [],
                isActive: selectedItem.isActive,
                locationId: serviceForm.locationId || null,
            });
            setServices(services.map(s => s.id === updated.id ? updated : s));
            handleClose();
        } catch (err: any) {
            setModalError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteService = async () => {
        try {
            if (!selectedItem || !('categoryId' in selectedItem)) return;
            setSubmitting(true);
            setModalError(null);
            await deleteAdminService(selectedItem.id);
            setServices(services.filter(s => s.id !== selectedItem.id));
            onDeleteModalClose();
            setSelectedItem(null);
        } catch (err: any) {
            setModalError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleActive = async (service: AdminService) => {
        try {
            const result = await toggleServiceActive(service.id);
            setServices(services.map(s =>
                s.id === service.id ? { ...s, isActive: result.isActive } : s
            ));
        } catch (err: any) {
            setError(err.message);
        }
    };

    const handleCreateCategory = async () => {
        try {
            if (!categoryForm.name) {
                setModalError(s.nameRequired);
                return;
            }
            setSubmitting(true);
            setModalError(null);
            const newCategory = await createAdminCategory(categoryForm as CreateCategoryData);
            setCategories(prev => [newCategory, ...prev].slice(0, pageSize));
            const nextTotalCount = totalCount + 1;
            setTotalCount(nextTotalCount);
            setTotalPages(Math.max(1, Math.ceil(nextTotalCount / pageSize)));
            setViewMode("categories");
            handleClose();
        } catch (err: any) {
            setModalError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleUpdateCategory = async () => {
        try {
            if (!selectedItem || !('services' in selectedItem)) return;
            setSubmitting(true);
            setModalError(null);
            const updated = await updateAdminCategory(selectedItem.id, {
                name: categoryForm.name!,
                description: categoryForm.description || null,
                displayOrder: categoryForm.displayOrder!,
                isActive: selectedItem.isActive,
            });
            setCategories(categories.map(c => c.id === updated.id ? updated : c));
            handleClose();
        } catch (err: any) {
            setModalError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteCategory = async () => {
        try {
            if (!selectedItem || !('services' in selectedItem)) return;
            setSubmitting(true);
            await deleteAdminCategory(selectedItem.id);
            setCategories(categories.filter(c => c.id !== selectedItem.id));
            onDeleteModalClose();
            setSelectedItem(null);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleBulkAssign = async () => {
        try {
            if (!selectedEmployee) return;
            setSubmitting(true);
            await bulkAssignServicesToEmployee(selectedEmployee.id, Array.from(selectedServices));
            await loadData();
            setSelectedEmployee(null);
            setSelectedServices(new Set());
            setViewMode("services");
        } catch (err: any) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const resetForms = () => {
        setServiceForm({
            name: "",
            description: "",
            durationMinutes: 30,
            bufferTimeMinutes: 0,
            price: 0,
            displayOrder: 0,
            categoryId: "",
            employeeIds: [],
            currency: tenantCurrency,
            locationId: locations.find((location) => location.isDefault)?.id || null,
        });
        setCategoryForm({
            name: "",
            description: "",
            displayOrder: 0,
        });
        setSelectedItem(null);
        setModalError(null);
    };

    const handleClose = () => {
        onClose();
        resetForms();
    };

    const openServiceModal = async (mode: "create" | "edit" | "view", service?: AdminService) => {
        // Ensure employees are loaded
        if (employees.length === 0) {
            try {
                const employeesData = await getEmployeesForAssignment();
                setEmployees(employeesData);
            } catch (err) {
                /* silent */
            }
        }

        if (mode === "edit" && service) {
            setSelectedItem(service);

            // Get the employee IDs
            const employeeIds = service.assignedEmployees?.map(emp => emp.id) || [];
            setServiceForm({
                name: service.name,
                description: service.description,
                durationMinutes: service.durationMinutes,
                bufferTimeMinutes: service.bufferTimeMinutes ?? 0,
                price: service.price,
                currency: tenantCurrency,
                displayOrder: service.displayOrder,
                categoryId: service.categoryId,
                employeeIds: employeeIds,
                locationId: service.locationId || locations.find((location) => location.isDefault)?.id || null,
            });
        } else if (mode === "create") {
            const defaultLocation = locations.find((location) => location.isDefault);
            setServiceForm((prev) => ({
                ...prev,
                currency: defaultLocation?.currency || tenantCurrency,
                locationId: defaultLocation?.id || null,
            }));
        } else if (mode === "view" && service) {
            setSelectedItem(service);
        }
        setModalMode(mode);
        onOpen();
    };

    const openCategoryModal = (mode: "create" | "edit" | "view", category?: AdminServiceCategory) => {
        if (mode === "edit" && category) {
            setSelectedItem(category);
            setCategoryForm({
                name: category.name,
                description: category.description,
                displayOrder: category.displayOrder,
            });
        } else if (mode === "view" && category) {
            setSelectedItem(category);
        }
        setModalMode(mode === "create" ? "create-category" : mode === "edit" ? "edit-category" : "view-category");
        onOpen();
    };

    const openDeleteModal = (item: AdminService | AdminServiceCategory) => {
        setSelectedItem(item);
        onDeleteModalOpen();
    };

    const MobileServiceCard = ({ service }: { service: AdminService }) => (
        <div className="bg-white border border-[#ECEBF2]/30 rounded-xl p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#6355E4] flex items-center justify-center text-white font-bold text-sm shrink-0">
                        {service.name.charAt(0)}
                    </div>
                    <div>
                        <div className="font-semibold text-[#1E1E1E] text-base">{service.name}</div>
                        <div className="text-xs text-gb-textSecondary mt-0.5">{service.categoryName}</div>
                    </div>
                </div>
                <Chip
                    size="sm"
                    variant="flat"
                    className={service.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}
                >
                    {service.isActive ? t.admin.active : t.admin.inactive}
                </Chip>
            </div>

            <div className="space-y-2 mb-3">
                {service.description && (
                    <p className="text-sm text-gb-textSecondary line-clamp-2">{service.description}</p>
                )}
                <div className="flex flex-wrap gap-2 mt-2">
                    <span className="flex items-center gap-1 text-xs bg-[#F6F5FA] px-3 py-1.5 rounded-full">
                        <Clock size={12} className="text-[#6355E4]" />
                        {service.durationMinutes} {t.admin.durationUnits.minShort}
                    </span>
                    <span className="flex items-center gap-1 text-xs bg-[#F6F5FA] px-3 py-1.5 rounded-full">
                        <DollarSign size={12} className="text-[#6355E4]" />
                        {formatPrice(service.price, service.currency)}
                    </span>
                    {/* Replace the single employeeName with multiple employees */}
                    {service.assignedEmployees && service.assignedEmployees.length > 0 && (
                        <div className="flex flex-wrap gap-1 w-full mt-1">
                            {service.assignedEmployees.slice(0, 2).map(emp => (
                                <span key={emp.id} className="flex items-center gap-1 text-xs bg-[#F6F5FA] px-2 py-1 rounded-full">
                                    <Users size={10} className="text-[#6355E4]" />
                                    {emp.name.split(' ')[0]}
                                </span>
                            ))}
                            {service.assignedEmployees.length > 2 && (
                                <span className="text-xs bg-[#F6F5FA] px-2 py-1 rounded-full">
                                    +{service.assignedEmployees.length - 2}
                                </span>
                            )}
                        </div>
                    )}
                </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#ECEBF2]/20">
                <div className="text-xs text-gb-textSecondary">
                    {fillTemplate(s.displayOrderTemplate, { order: service.displayOrder })}
                </div>
                <div className="flex gap-2">
                    <Button
                        size="sm"
                        isIconOnly
                        variant="flat"
                        className="bg-[#F6F5FA] text-[#6355E4] hover:bg-[#6355E4]/10"
                        aria-label={fillTemplate(s.viewAriaLabelTemplate, { name: service.name })}
                        onPress={() => openServiceModal("view", service)}
                    >
                        <Eye size={14} />
                    </Button>
                    <Button
                        size="sm"
                        isIconOnly
                        variant="flat"
                        className="bg-[#F6F5FA] text-[#6355E4] hover:bg-[#6355E4]/10"
                        aria-label={fillTemplate(s.editAriaLabelTemplate, { name: service.name })}
                        onPress={() => openServiceModal("edit", service)}
                    >
                        <Edit size={14} />
                    </Button>
                    <Button
                        size="sm"
                        isIconOnly
                        variant="flat"
                        className="bg-red-50 text-red-500 hover:bg-red-100"
                        aria-label={fillTemplate(s.deleteAriaLabelTemplate, { name: service.name })}
                        onPress={() => openDeleteModal(service)}
                    >
                        <Trash2 size={14} />
                    </Button>
                </div>
            </div>
        </div>
    );

    const MobileCategoryCard = ({ category }: { category: AdminServiceCategory }) => {
        const icon = categoryIcons[category.name] || <Tag className="w-5 h-5" />;
        return (
            <div className="bg-white border border-[#ECEBF2]/30 rounded-xl p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#6355E4] flex items-center justify-center text-white">
                            {icon}
                        </div>
                        <div>
                            <div className="font-semibold text-[#1E1E1E] text-base">{category.name}</div>
                            <div className="text-xs text-gb-textSecondary mt-0.5">
                                {category.services.length} Services
                            </div>
                        </div>
                    </div>
                    <Chip
                        size="sm"
                        variant="flat"
                        className={category.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}
                    >
                        {category.isActive ? t.admin.active : t.admin.inactive}
                    </Chip>
                </div>

                {category.description && (
                    <p className="text-sm text-gb-textSecondary mb-3 line-clamp-2">{category.description}</p>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-[#ECEBF2]/20">
                    <div className="text-xs text-gb-textSecondary">
                        {fillTemplate(s.displayOrderTemplate, { order: category.displayOrder })}
                    </div>
                    <div className="flex gap-2">
                        <Button
                            size="sm"
                            isIconOnly
                            variant="flat"
                            className="bg-[#F6F5FA] text-[#6355E4] hover:bg-[#6355E4]/10"
                            aria-label={fillTemplate(s.viewAriaLabelTemplate, { name: category.name })}
                            onPress={() => openCategoryModal("view", category)}
                        >
                            <Eye size={14} />
                        </Button>
                        <Button
                            size="sm"
                            isIconOnly
                            variant="flat"
                            className="bg-[#F6F5FA] text-[#6355E4] hover:bg-[#6355E4]/10"
                            aria-label={fillTemplate(s.editAriaLabelTemplate, { name: category.name })}
                            onPress={() => openCategoryModal("edit", category)}
                        >
                            <Edit size={14} />
                        </Button>
                        <Button
                            size="sm"
                            isIconOnly
                            variant="flat"
                            className="bg-red-50 text-red-500 hover:bg-red-100"
                            aria-label={fillTemplate(s.deleteAriaLabelTemplate, { name: category.name })}
                            onPress={() => openDeleteModal(category)}
                            isDisabled={category.services.length > 0}
                        >
                            <Trash2 size={14} />
                        </Button>
                    </div>
                </div>
            </div>
        );
    };

    if (loading && services.length === 0 && categories.length === 0) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-[#F6F5FA] via-[#F6F5FA] to-white flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="w-12 h-12 text-[#ECEBF2] animate-spin mx-auto mb-4" />
                    <p className="text-gb-textSecondary">{s.loadingData}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#F6F5FA] to-white py-6 sm:py-8 px-3 sm:px-4">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <Link
                                href="/admin"
                                className="p-2 hover:bg-[#ECEBF2]/20 rounded-lg transition-colors lg:hidden"
                            >
                                <ArrowLeft size={20} className="text-gb-textSecondary" />
                            </Link>
                            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E1E1E]">{s.pageTitle}</h1>
                            {totalCount > 0 && viewMode !== "assignments" && (
                                <span className="bg-[#6355E4]/10 text-[#6355E4] text-sm font-semibold px-3 py-1 rounded-full">
                                    {totalCount}
                                </span>
                            )}
                        </div>
                        <p className="text-sm text-gb-textSecondary">{s.pageSubtitle}</p>
                    </div>
                    {viewMode === "services" && (
                        <Button
                            className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                            startContent={<Plus size={18} />}
                            onPress={() => openServiceModal("create")}
                        >
                            {s.newService}
                        </Button>
                    )}
                    {viewMode === "categories" && (
                        <Button
                            className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                            startContent={<Plus size={18} />}
                            onPress={() => openCategoryModal("create")}
                        >
                            {s.newCategory}
                        </Button>
                    )}
                </div>

                {/* Friseur: Preis & Dauer nach Haarlänge */}
                <HairLengthSettingsCard />

                {/* Beauty: Mindestabstand zwischen Behandlungen */}
                <MinIntervalSettingsCard />

                {/* Nails: Auffüll-Regel */}
                <FollowUpRuleCard />

                {/* Beauty: Gesundheitsfragen vor der Buchung */}
                <HealthQuestionsCard />

                {/* Alle Branchen: Mindestalter & Pflegehinweise */}
                <ServiceExtrasCard />

                {/* Massage/Beauty/Physio: Räume & Liegen, Partnermassage */}
                <ResourcesCard />

                {/* View Tabs */}
                <div className="flex gap-2 mb-6">
                    <Button
                        className={`flex-1 py-6 font-medium transition-all ${viewMode === "services"
                            ? "bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white shadow-lg shadow-[#6355E4]/20"
                            : "bg-white text-gb-textSecondary border border-[#ECEBF2]/30 hover:bg-[#F6F5FA]"
                            }`}
                        onPress={() => {
                            setViewMode("services");
                            setPage(1);
                            setSearchTerm("");
                        }}
                    >
                        {s.tabServices}
                    </Button>
                    <Button
                        className={`flex-1 py-6 font-medium transition-all ${viewMode === "categories"
                            ? "bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white shadow-lg shadow-[#6355E4]/20"
                            : "bg-white text-gb-textSecondary border border-[#ECEBF2]/30 hover:bg-[#F6F5FA]"
                            }`}
                        onPress={() => {
                            setViewMode("categories");
                            setPage(1);
                            setSearchTerm("");
                        }}
                    >
                        {s.tabCategories}
                    </Button>
                    <Button
                        className={`flex-1 py-6 font-medium transition-all ${viewMode === "assignments"
                            ? "bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white shadow-lg shadow-[#6355E4]/20"
                            : "bg-white text-gb-textSecondary border border-[#ECEBF2]/30 hover:bg-[#F6F5FA]"
                            }`}
                        onPress={() => {
                            setViewMode("assignments");
                            setSearchTerm("");
                        }}
                    >
                        {s.tabAssignments}
                    </Button>
                </div>

                <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-6 flex flex-col gap-3 rounded-lg border border-[#6355E4]/20 bg-[#6355E4]/5 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                    <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#6355E4] shadow-sm">
                            <Info size={18} />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-[#1E1E1E]">{s.guideBannerTitle}</p>
                            <p className="mt-0.5 text-sm text-[#5F5F5F]">
                                {s.guideBannerDesc}
                            </p>
                        </div>
                    </div>
                    <Button
                        size="sm"
                        variant="flat"
                        className="self-start bg-white text-[#6355E4] font-semibold sm:self-center"
                        startContent={<Info size={15} />}
                        onPress={openServicesGuide}
                    >
                        {s.openGuide}
                    </Button>
                </motion.div>

                {/* Search Bar - Only show for services and categories */}
                {viewMode !== "assignments" && (
                    <Card className="mb-6 border border-[#ECEBF2]/30 shadow-lg">
                        <CardBody className="p-4">
                            <div className="flex gap-2">
                                <Input
                                    placeholder={viewMode === "services"
                                        ? s.searchServicesPlaceholder
                                        : s.searchCategoriesPlaceholder
                                    }
                                    startContent={<Search size={18} className="text-gb-textSecondary" />}
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    onKeyDown={handleSearchKeyDown}
                                    classNames={inputClassNames}
                                    className="flex-1"
                                />
                                <Button
                                    className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold"
                                    onPress={() => setPage(1)}
                                >
                                    {t.admin.search}
                                </Button>
                                {searchTerm && (
                                    <Button
                                        className="bg-[#F6F5FA] text-[#1E1E1E] font-semibold"
                                        onPress={() => setSearchTerm("")}
                                    >
                                        <X size={16} className="mr-2" />
                                        {s.reset}
                                    </Button>
                                )}
                            </div>
                        </CardBody>
                    </Card>
                )}

                {/* Error Display */}
                {error && (
                    <div className="flex items-center gap-2 p-3 mb-4 bg-red-50 rounded-xl border border-red-200 text-red-600 text-sm">
                        <AlertCircle size={15} /> {error}
                    </div>
                )}

                {/* Content Card */}
                <Card className="border border-[#ECEBF2]/30 shadow-xl">
                    <CardBody className="p-0">
                        {loading ? (
                            <div className="flex justify-center py-16">
                                <Spinner size="lg" />
                            </div>
                        ) : viewMode === "services" ? (
                            // Services View
                            services.length === 0 ? (
                                <div className="text-center py-16 text-gb-textSecondary">
                                    <Scissors className="mx-auto mb-4 text-[#ECEBF2]" size={48} />
                                    <p className="font-medium">{s.noServicesFound}</p>
                                    {searchTerm && (
                                        <Button
                                            size="sm"
                                            className="mt-3 bg-[#F6F5FA] text-[#1E1E1E]"
                                            onPress={() => setSearchTerm("")}
                                        >
                                            {s.resetSearch}
                                        </Button>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {/* Desktop Table */}
                                    <div className="hidden md:block overflow-x-auto">
                                        <table className="w-full">
                                            <thead className="bg-[#F6F5FA] border-b border-[#ECEBF2]/30">
                                                <tr>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{t.admin.service}</th>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">Details</th>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{s.category}</th>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{t.admin.employees}</th>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{t.admin.status}</th>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{t.admin.actions}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[#ECEBF2]/10">
                                                {services.map((service, index) => (
                                                    <tr
                                                        key={service.id}
                                                        className={`hover:bg-[#F6F5FA]/60 transition-colors cursor-pointer ${index % 2 === 0 ? "bg-white" : "bg-[#F6F5FA]/20"
                                                            }`}
                                                        onClick={() => openServiceModal("view", service)}
                                                    >
                                                        <td className="px-5 py-4">
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-8 h-8 rounded-full bg-[#6355E4] flex items-center justify-center text-white font-bold text-sm shrink-0">
                                                                    {service.name.charAt(0)}
                                                                </div>
                                                                <div>
                                                                    <div className="font-semibold text-[#1E1E1E] text-sm">{service.name}</div>
                                                                    <div className="text-xs text-gb-textSecondary">ID: {service.id.slice(-8)}</div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            <div className="flex items-center gap-3">
                                                                <span className="flex items-center gap-1 text-xs bg-[#F6F5FA] px-2 py-1 rounded-full">
                                                                    <Clock size={10} className="text-[#6355E4]" />
                                                                    {service.durationMinutes} {t.admin.durationUnits.minShort}
                                                                </span>
                                                                <span className="flex items-center gap-1 text-xs bg-[#F6F5FA] px-2 py-1 rounded-full">
                                                                    <DollarSign size={10} className="text-[#6355E4]" />
                                                                    {formatPrice(service.price, service.currency)}
                                                                </span>
                                                                <span className="text-xs text-gb-textSecondary">
                                                                    #{service.displayOrder}
                                                                </span>
                                                            </div>
                                                            {service.description && (
                                                                <p className="text-xs text-gb-textSecondary mt-1 line-clamp-1 max-w-[200px]">
                                                                    {service.description}
                                                                </p>
                                                            )}
                                                            {service.locationName && (
                                                                <p className="mt-1 flex items-center gap-1 text-xs text-[#6355E4]">
                                                                    <MapPin size={10} /> {service.locationName}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            <Chip size="sm" variant="flat" className="bg-[#6355E4]/10 text-[#6355E4]">
                                                                {service.categoryName}
                                                            </Chip>
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            {service.assignedEmployees && service.assignedEmployees.length > 0 ? (
                                                                <div className="flex flex-wrap gap-1">
                                                                    {service.assignedEmployees.slice(0, 2).map(emp => (
                                                                        <Chip key={emp.id} size="sm" variant="flat" className="bg-[#6355E4]/10 text-[#6355E4] text-xs">
                                                                            {emp.name.split(' ')[0]}
                                                                        </Chip>
                                                                    ))}
                                                                    {service.assignedEmployees.length > 2 && (
                                                                        <Chip size="sm" variant="flat" className="bg-[#6355E4]/10 text-[#6355E4] text-xs">
                                                                            +{service.assignedEmployees.length - 2}
                                                                        </Chip>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs text-gb-textSecondary">—</span>
                                                            )}
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            <Chip
                                                                size="sm"
                                                                variant="flat"
                                                                className={service.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}
                                                            >
                                                                {service.isActive ? t.admin.active : t.admin.inactive}
                                                            </Chip>
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                                                <Button
                                                                    size="sm"
                                                                    isIconOnly
                                                                    variant="flat"
                                                                    className="bg-[#F6F5FA] text-[#6355E4] hover:bg-[#6355E4]/10"
                                                                    aria-label={fillTemplate(s.editAriaLabelTemplate, { name: service.name })}
                                                                    onPress={() => openServiceModal("edit", service)}
                                                                >
                                                                    <Edit size={14} />
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    isIconOnly
                                                                    variant="flat"
                                                                    className={`${service.isActive
                                                                        ? "bg-amber-50 text-amber-600 hover:bg-amber-100"
                                                                        : "bg-green-50 text-green-600 hover:bg-green-100"
                                                                        }`}
                                                                    aria-label={fillTemplate(service.isActive ? s.deactivateAriaLabelTemplate : s.activateAriaLabelTemplate, { name: service.name })}
                                                                    onPress={() => handleToggleActive(service)}
                                                                >
                                                                    {service.isActive ? <EyeOff size={14} /> : <Eye size={14} />}
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    isIconOnly
                                                                    variant="flat"
                                                                    className="bg-red-50 text-red-500 hover:bg-red-100"
                                                                    aria-label={fillTemplate(s.deleteAriaLabelTemplate, { name: service.name })}
                                                                    onPress={() => openDeleteModal(service)}
                                                                >
                                                                    <Trash2 size={14} />
                                                                </Button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Mobile Cards */}
                                    <div className="md:hidden p-4">
                                        {services.map((service) => (
                                            <MobileServiceCard key={service.id} service={service} />
                                        ))}
                                    </div>
                                </>
                            )
                        ) : viewMode === "categories" ? (
                            // Categories View
                            categories.length === 0 ? (
                                <div className="text-center py-16 text-gb-textSecondary">
                                    <Tag className="mx-auto mb-4 text-[#ECEBF2]" size={48} />
                                    <p className="font-medium">{s.noCategoriesFound}</p>
                                    {searchTerm && (
                                        <Button
                                            size="sm"
                                            className="mt-3 bg-[#F6F5FA] text-[#1E1E1E]"
                                            onPress={() => setSearchTerm("")}
                                        >
                                            {s.resetSearch}
                                        </Button>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {/* Desktop Table */}
                                    <div className="hidden md:block overflow-x-auto">
                                        <table className="w-full">
                                            <thead className="bg-[#F6F5FA] border-b border-[#ECEBF2]/30">
                                                <tr>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{s.category}</th>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{t.admin.description}</th>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">Services</th>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{s.order}</th>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{t.admin.status}</th>
                                                    <th className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{t.admin.actions}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[#ECEBF2]/10">
                                                {categories.map((category, index) => {
                                                    const icon = categoryIcons[category.name] || <Tag className="w-4 h-4" />;
                                                    return (
                                                        <tr
                                                            key={category.id}
                                                            className={`hover:bg-[#F6F5FA]/60 transition-colors cursor-pointer ${index % 2 === 0 ? "bg-white" : "bg-[#F6F5FA]/20"
                                                                }`}
                                                            onClick={() => openCategoryModal("view", category)}
                                                        >
                                                            <td className="px-5 py-4">
                                                                <div className="flex items-center gap-3">
                                                                    <div className="w-8 h-8 rounded-full bg-[#6355E4] flex items-center justify-center text-white shrink-0">
                                                                        {icon}
                                                                    </div>
                                                                    <div className="font-semibold text-[#1E1E1E] text-sm">
                                                                        {category.name}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="px-5 py-4">
                                                                <p className="text-sm text-gb-textSecondary line-clamp-1 max-w-[250px]">
                                                                    {category.description || "—"}
                                                                </p>
                                                            </td>
                                                            <td className="px-5 py-4">
                                                                <Chip size="sm" variant="flat" className="bg-[#6355E4]/10 text-[#6355E4]">
                                                                    {category.services.length}
                                                                </Chip>
                                                            </td>
                                                            <td className="px-5 py-4 text-sm text-gb-textSecondary">
                                                                {category.displayOrder}
                                                            </td>
                                                            <td className="px-5 py-4">
                                                                <Chip
                                                                    size="sm"
                                                                    variant="flat"
                                                                    className={category.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}
                                                                >
                                                                    {category.isActive ? t.admin.active : t.admin.inactive}
                                                                </Chip>
                                                            </td>
                                                            <td className="px-5 py-4">
                                                                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                                                    <Button
                                                                        size="sm"
                                                                        isIconOnly
                                                                        variant="flat"
                                                                        className="bg-[#F6F5FA] text-[#6355E4] hover:bg-[#6355E4]/10"
                                                                        aria-label={fillTemplate(s.editAriaLabelTemplate, { name: category.name })}
                                                                        onPress={() => openCategoryModal("edit", category)}
                                                                    >
                                                                        <Edit size={14} />
                                                                    </Button>
                                                                    <Button
                                                                        size="sm"
                                                                        isIconOnly
                                                                        variant="flat"
                                                                        className="bg-red-50 text-red-500 hover:bg-red-100"
                                                                        aria-label={fillTemplate(s.deleteAriaLabelTemplate, { name: category.name })}
                                                                        onPress={() => openDeleteModal(category)}
                                                                        isDisabled={category.services.length > 0}
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </Button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Mobile Cards */}
                                    <div className="md:hidden p-4">
                                        {categories.map((category) => (
                                            <MobileCategoryCard key={category.id} category={category} />
                                        ))}
                                    </div>
                                </>
                            )
                        ) : (
                            // Assignments View
                            <div className="p-6">
                                {employees.length === 0 ? (
                                    <div className="text-center py-16 text-gb-textSecondary">
                                        <Users className="mx-auto mb-4 text-[#ECEBF2]" size={48} />
                                        <p className="font-medium">{s.noEmployeesFound}</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {employees.map((employee) => (
                                            <Card key={employee.id} className="border border-[#ECEBF2]/30 hover:shadow-lg transition-shadow">
                                                <CardBody className="p-5">
                                                    <div className="flex items-start justify-between mb-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-12 h-12 rounded-full bg-[#6355E4] flex items-center justify-center text-white font-bold text-lg">
                                                                {employee.name.charAt(0)}
                                                            </div>
                                                            <div>
                                                                <h3 className="font-bold text-[#1E1E1E] text-lg">{employee.name}</h3>
                                                                <p className="text-sm text-gb-textSecondary">{employee.role}</p>
                                                                {employee.specialty && (
                                                                    <p className="text-xs text-[#6355E4] mt-1">{employee.specialty}</p>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <Chip size="sm" variant="flat" className="bg-[#6355E4]/10 text-[#6355E4]">
                                                            {employee.serviceCount} Services
                                                        </Chip>
                                                    </div>

                                                    <div className="mb-4">
                                                        <p className="text-xs text-gb-textSecondary mb-2">{s.assignedServicesLabel}</p>
                                                        <div className="flex flex-wrap gap-2">
                                                            {services
                                                                .filter(svc => svc.assignedEmployees?.some(emp => emp.id === employee.id))
                                                                .slice(0, 5)
                                                                .map(svc => (
                                                                    <Chip
                                                                        key={svc.id}
                                                                        size="sm"
                                                                        variant="flat"
                                                                        className="bg-[#F6F5FA] text-[#1E1E1E]"
                                                                    >
                                                                        {svc.name}
                                                                    </Chip>
                                                                ))}
                                                            {employee.serviceCount > 5 && (
                                                                <Chip size="sm" variant="flat" className="bg-[#F6F5FA] text-[#1E1E1E]">
                                                                    {fillTemplate(s.moreServicesInListTemplate, { count: employee.serviceCount - 5 })}
                                                                </Chip>
                                                            )}
                                                            {employee.serviceCount === 0 && (
                                                                <p className="text-xs text-gb-textSecondary">{s.noServicesAssigned}</p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <Button
                                                        fullWidth
                                                        className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                                                        onPress={() => {
                                                            setSelectedEmployee(employee);
                                                            setSelectedServices(new Set(
                                                                services
                                                                    .filter(svc => svc.assignedEmployees?.some(emp => emp.id === employee.id))
                                                                    .map(svc => svc.id)
                                                            ));
                                                        }}
                                                    >
                                                        {s.assignServicesBtn}
                                                    </Button>
                                                </CardBody>
                                            </Card>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Pagination - Only for services and categories */}
                        {viewMode !== "assignments" && totalPages > 1 && (
                            <div className="flex items-center justify-between px-5 py-4 border-t border-[#ECEBF2]/20">
                                <div className="text-sm text-gb-textSecondary">
                                    {fillTemplate(s.paginationPageTemplate, { page, totalPages })}
                                </div>
                                <div className="flex gap-2">
                                    <Button
                                        size="sm"
                                        variant="flat"
                                        isDisabled={page <= 1}
                                        onPress={() => setPage(p => Math.max(1, p - 1))}
                                        startContent={<ChevronLeft size={15} />}
                                        className="bg-[#F6F5FA] text-[#1E1E1E] font-semibold"
                                    >
                                        {t.back}
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="flat"
                                        isDisabled={page >= totalPages}
                                        onPress={() => setPage(p => Math.min(totalPages, p + 1))}
                                        endContent={<ChevronRight size={15} />}
                                        className="bg-[#F6F5FA] text-[#1E1E1E] font-semibold"
                                    >
                                        {t.next}
                                    </Button>
                                </div>
                            </div>
                        )}
                    </CardBody>
                </Card>

                {/* Assignment Modal */}
                <Modal
                    isOpen={selectedEmployee !== null}
                    onClose={() => {
                        setSelectedEmployee(null);
                        setSelectedServices(new Set());
                    }}
                    size="2xl"
                    scrollBehavior="inside"
                    classNames={modalClassNames}
                >
                    <ModalContent>
                        {(onClose) => (
                            <>
                                <ModalHeader>
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-[#6355E4] flex items-center justify-center">
                                            <Users size={18} className="text-white" />
                                        </div>
                                        <div>
                                            <h2 className="text-lg font-bold text-[#1E1E1E]">{s.assignServicesBtn}</h2>
                                            {selectedEmployee && (
                                                <p className="text-xs text-gb-textSecondary">
                                                    {selectedEmployee.name} · {selectedEmployee.role}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </ModalHeader>

                                <ModalBody>
                                    <AssignmentModalContent
                                        employee={selectedEmployee!}
                                        services={services}
                                        selectedServices={selectedServices}
                                        setSelectedServices={setSelectedServices}
                                        onAssign={handleBulkAssign}
                                        onClose={onClose}
                                        submitting={submitting}
                                        tenantCurrency={tenantCurrency}
                                    />
                                </ModalBody>
                            </>
                        )}
                    </ModalContent>
                </Modal>

                {/* Service Modals */}
                <ServiceModals
                    isOpen={isOpen}
                    modalMode={modalMode}
                    selectedItem={selectedItem}
                    serviceForm={serviceForm}
                    setServiceForm={setServiceForm}
                    categories={categories}
                    employees={employees}
                    tenantCurrency={tenantCurrency}
                    locations={locations}
                    modalError={modalError}
                    submitting={submitting}
                    onSave={modalMode === "create" ? handleCreateService : handleUpdateService}
                    onClose={handleClose}
                />

                {/* Category Modals */}
                <CategoryModals
                    isOpen={isOpen}
                    modalMode={modalMode}
                    selectedItem={selectedItem}
                    categoryForm={categoryForm}
                    setCategoryForm={setCategoryForm}
                    modalError={modalError}
                    submitting={submitting}
                    onSave={modalMode === "create-category" ? handleCreateCategory : handleUpdateCategory}
                    onClose={handleClose}
                />

                {/* View Modals */}
                <ViewModals
                    isOpen={isOpen}
                    modalMode={modalMode}
                    selectedItem={selectedItem}
                    categories={categories}
                    employees={employees}
                    services={services}
                    tenantCurrency={tenantCurrency}
                    onClose={handleClose}
                    onEdit={() => {
                        if (selectedItem && 'categoryId' in selectedItem) {
                            handleClose();
                            openServiceModal("edit", selectedItem as AdminService);
                        } else if (selectedItem && 'services' in selectedItem) {
                            handleClose();
                            openCategoryModal("edit", selectedItem as AdminServiceCategory);
                        }
                    }}
                />

                {/* Delete Confirmation Modal */}
                <DeleteModal
                    isOpen={isDeleteModalOpen}
                    selectedItem={selectedItem}
                    submitting={submitting}
                    deleteError={modalError}
                    onConfirm={'categoryId' in (selectedItem || {}) ? handleDeleteService : handleDeleteCategory}
                    onClose={() => {
                        onDeleteModalClose();
                        setSelectedItem(null);
                        setModalError(null);
                    }}
                />

                <AnimatePresence>
                    {showServicesGuide && (
                        <motion.div
                            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                        >
                            <motion.div
                                className="w-full max-w-lg rounded-lg border border-[#ECEBF2]/40 bg-white shadow-2xl"
                                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 16, scale: 0.98 }}
                                transition={{ duration: 0.22, ease: "easeOut" }}
                            >
                                <div className="flex items-start justify-between gap-4 border-b border-[#ECEBF2]/30 p-5">
                                    <div className="flex items-start gap-3">
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#6355E4]/10 text-[#6355E4]">
                                            <Info size={20} />
                                        </div>
                                        <div>
                                            <p className="text-xs font-semibold uppercase tracking-wide text-[#6355E4]">
                                                {fillTemplate(t.booking.stepOf, { current: guideStep + 1, total: servicesGuideSteps.length })}
                                            </p>
                                            <h2 className="mt-1 text-lg font-bold text-[#1E1E1E]">
                                                {servicesGuideSteps[guideStep].title}
                                            </h2>
                                        </div>
                                    </div>
                                    <Button
                                        isIconOnly
                                        size="sm"
                                        variant="light"
                                        className="text-gb-textSecondary"
                                        onPress={closeServicesGuide}
                                        aria-label={s.closeGuideAria}
                                    >
                                        <X size={18} />
                                    </Button>
                                </div>

                                <div className="p-5">
                                    <AnimatePresence mode="wait">
                                        <motion.div
                                            key={guideStep}
                                            initial={{ opacity: 0, x: 18 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            exit={{ opacity: 0, x: -18 }}
                                            transition={{ duration: 0.18 }}
                                        >
                                            <p className="text-sm leading-6 text-[#5F5F5F]">
                                                {servicesGuideSteps[guideStep].description}
                                            </p>
                                        </motion.div>
                                    </AnimatePresence>

                                    <div className="mt-6 flex gap-2">
                                        {servicesGuideSteps.map((step, index) => (
                                            <button
                                                key={step.title}
                                                type="button"
                                                className={`h-2 flex-1 rounded-full transition-colors ${
                                                    index === guideStep ? "bg-[#6355E4]" : "bg-[#ECEBF2]/45"
                                                }`}
                                                onClick={() => setGuideStep(index)}
                                                aria-label={fillTemplate(s.stepButtonAriaTemplate, { n: index + 1 })}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div className="flex flex-col-reverse gap-2 border-t border-[#ECEBF2]/30 p-5 sm:flex-row sm:justify-between">
                                    <Button
                                        variant="flat"
                                        className="bg-[#F6F5FA] text-[#1E1E1E] font-semibold"
                                        isDisabled={guideStep === 0}
                                        startContent={<ChevronLeft size={16} />}
                                        onPress={() => setGuideStep((step) => Math.max(0, step - 1))}
                                    >
                                        {t.back}
                                    </Button>
                                    {guideStep < servicesGuideSteps.length - 1 ? (
                                        <Button
                                            className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold"
                                            endContent={<ChevronRight size={16} />}
                                            onPress={() => setGuideStep((step) => Math.min(servicesGuideSteps.length - 1, step + 1))}
                                        >
                                            {t.next}
                                        </Button>
                                    ) : (
                                        <Button
                                            className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold"
                                            startContent={<Plus size={16} />}
                                            onPress={() => {
                                                closeServicesGuide();
                                                setViewMode("categories");
                                                setPage(1);
                                                setSearchTerm("");
                                                openCategoryModal("create");
                                            }}
                                        >
                                            {s.guideStep1Title}
                                        </Button>
                                    )}
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}

// Service Modal Component
function ServiceModals({
    isOpen,
    modalMode,
    selectedItem,
    serviceForm,
    setServiceForm,
    categories,
    employees,
    tenantCurrency,
    locations,
    modalError,
    submitting,
    onSave,
    onClose
}: {
    isOpen: boolean;
    modalMode: ModalMode | null;
    selectedItem: AdminService | AdminServiceCategory | null;
    serviceForm: Partial<CreateServiceData>;
    setServiceForm: (form: any) => void;
    categories: AdminServiceCategory[];
    employees: EmployeeForAssignment[];
    tenantCurrency: string;
    locations: BusinessLocation[];
    modalError: string | null;
    submitting: boolean;
    onSave: () => void;
    onClose: () => void;
}) {
    const { t } = useTranslation();
    const s = t.admin.servicesPage;
    const currencyLabels = getCurrencyLabels(t);
    const isCreateOrEdit = modalMode === "create" || modalMode === "edit";
    const [showCurrencyInfo, setShowCurrencyInfo] = useState(false);
    const selectedLocation = locations.find((location) => location.id === serviceForm.locationId);
    const selectedCurrency = (selectedLocation?.currency || tenantCurrency || serviceForm.currency || "EUR").toUpperCase();
    const selectedCurrencyLabel = currencyLabels[selectedCurrency] || selectedCurrency;
    const selectedCurrencySymbol = currencySymbols[selectedCurrency] || selectedCurrency;
    const employeeOptions = [
        { id: "none", name: s.pleaseSelect, role: "" },
        ...employees,
    ];

    return (
        <Modal
            isOpen={isOpen && (modalMode === "create" || modalMode === "edit")}
            onClose={onClose}
            size="2xl"
            placement="center"
            classNames={modalClassNames}
        >
            <ModalContent>
                {(onClose) => (
                    <>
                        <ModalHeader>
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#6355E4] flex items-center justify-center">
                                    {modalMode === "edit" ? (
                                        <Edit size={15} className="text-white" />
                                    ) : (
                                        <Plus size={15} className="text-white" />
                                    )}
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-[#1E1E1E]">
                                        {modalMode === "edit" ? s.serviceModalEditTitle : s.serviceModalCreateTitle}
                                    </h2>
                                    <p className="text-xs text-gb-textSecondary">
                                        {modalMode === "edit"
                                            ? s.serviceModalEditSubtitle
                                            : s.serviceModalCreateSubtitle}
                                    </p>
                                </div>
                            </div>
                        </ModalHeader>

                        <ModalBody>
                            <div className="space-y-4">
                                {modalError && (
                                    <div className="flex items-center gap-2 p-3 bg-red-50 rounded-xl border border-red-200 text-red-600 text-sm">
                                        <AlertCircle size={14} /> {modalError}
                                    </div>
                                )}

                                <Input
                                    label={t.admin.name}
                                    placeholder={s.servicePlaceholderName}
                                    value={serviceForm.name || ""}
                                    onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                                    isRequired
                                    isDisabled={submitting}
                                    classNames={inputClassNames}
                                />

                                <Textarea
                                    label={t.admin.description}
                                    placeholder={s.serviceDescPlaceholder}
                                    value={serviceForm.description || ""}
                                    onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                                    isDisabled={submitting}
                                    classNames={inputClassNames}
                                />

                                <div className="grid grid-cols-2 gap-3">
                                    <Input
                                        label={s.durationMinutesLabel}
                                        type="number"
                                        min={5}
                                        value={serviceForm.durationMinutes?.toString() || "30"}
                                        onChange={(e) => setServiceForm({ ...serviceForm, durationMinutes: parseInt(e.target.value) })}
                                        isRequired
                                        isDisabled={submitting}
                                        endContent={<Clock size={16} className="text-gb-textSecondary" />}
                                        classNames={inputClassNames}
                                    />
                                    <Input
                                        label={s.bufferTimeLabel}
                                        type="number"
                                        min={0}
                                        max={120}
                                        value={(serviceForm.bufferTimeMinutes ?? 0).toString()}
                                        onChange={(e) => setServiceForm({ ...serviceForm, bufferTimeMinutes: parseInt(e.target.value) || 0 })}
                                        isDisabled={submitting}
                                        description={s.bufferTimeDesc}
                                        classNames={inputClassNames}
                                    />
                                </div>

                                <Select
                                    label={s.locationLabel}
                                    selectedKeys={serviceForm.locationId ? [serviceForm.locationId] : []}
                                    onSelectionChange={(keys) => {
                                        const locationId = Array.from(keys)[0]?.toString() || "";
                                        const location = locations.find((item) => item.id === locationId);
                                        setServiceForm({
                                            ...serviceForm,
                                            locationId,
                                            currency: location?.currency || tenantCurrency,
                                        });
                                    }}
                                    isRequired
                                    isDisabled={submitting || locations.length === 0}
                                    description={locations.length === 0
                                        ? s.locationRequiredNote
                                        : s.locationCurrencyNote}
                                >
                                    {locations.map((location) => (
                                        <SelectItem key={location.id} textValue={`${location.name} (${location.currency})`}>
                                            {location.name} · {location.city} · {location.currency}
                                        </SelectItem>
                                    ))}
                                </Select>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <button
                                        type="button"
                                        className="text-left"
                                        onClick={() => setShowCurrencyInfo(true)}
                                        disabled={submitting}
                                    >
                                        <Input
                                            label={`${s.currencyLabel} *`}
                                            value={selectedCurrencyLabel}
                                            isReadOnly
                                            isDisabled={submitting}
                                            description={s.currencyReadonlyDesc}
                                            classNames={inputClassNames}
                                        />
                                    </button>
                                    <Input
                                        label={t.admin.price}
                                        type="number"
                                        min={0}
                                        step={0.01}
                                        value={serviceForm.price?.toString() || "0"}
                                        onChange={(e) => setServiceForm({ ...serviceForm, price: parseFloat(e.target.value) })}
                                        isRequired
                                        isDisabled={submitting}
                                        startContent={<span className="text-sm font-semibold text-gb-textSecondary">{selectedCurrencySymbol}</span>}
                                        classNames={inputClassNames}
                                    />
                                </div>

                                {showCurrencyInfo && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="flex items-start gap-2 rounded-lg border border-[#6355E4]/20 bg-[#6355E4]/5 p-3 text-sm text-[#5F5F5F]"
                                    >
                                        <Info size={16} className="mt-0.5 shrink-0 text-[#6355E4]" />
                                        <div className="flex-1">
                                            {s.currencyInfoText}
                                        </div>
                                        <button
                                            type="button"
                                            className="text-gb-textSecondary hover:text-[#1E1E1E]"
                                            onClick={() => setShowCurrencyInfo(false)}
                                            aria-label={s.closeCurrencyInfoAria}
                                        >
                                            <X size={15} />
                                        </button>
                                    </motion.div>
                                )}

                                <Input
                                    label={s.displayOrderFieldLabel}
                                    type="number"
                                    min={0}
                                    value={serviceForm.displayOrder?.toString() || "0"}
                                    onChange={(e) => setServiceForm({ ...serviceForm, displayOrder: parseInt(e.target.value) })}
                                    isDisabled={submitting}
                                    classNames={inputClassNames}
                                />

                                {/* Kategorie Select */}
                                <Select
                                    label={s.category}
                                    placeholder={s.categoryPlaceholder}
                                    selectedKeys={serviceForm.categoryId ? [serviceForm.categoryId] : []}
                                    onChange={(e) => {
                                        const value = e.target.value;
                                        if (value) {
                                            setServiceForm({ ...serviceForm, categoryId: value });
                                        }
                                    }}
                                    isRequired
                                    isDisabled={submitting}
                                    classNames={{
                                        trigger: "bg-[#F6F5FA] border border-[#ECEBF2]/30 hover:border-[#6355E4] data-[focus=true]:border-[#6355E4]",
                                        label: "text-gb-textSecondary",
                                        value: "text-[#1E1E1E]",
                                    }}
                                >
                                    {categories.filter(cat => cat.isActive).map((cat) => (
                                        <SelectItem key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </SelectItem>
                                    ))}
                                </Select>

                                {/* Mitarbeiter Multi-Select */}
                                <Select
                                    label={s.employeesOptionalLabel}
                                    placeholder={s.pleaseSelect}
                                    selectionMode="multiple"
                                    selectedKeys={new Set(serviceForm.employeeIds || [])}
                                    onSelectionChange={(keys) => {
                                        if (keys === "all") {
                                            setServiceForm({ ...serviceForm, employeeIds: employees.map((emp) => emp.id) });
                                            return;
                                        }

                                        const selectedKeys = Array.from(keys) as string[];
                                        if (selectedKeys.includes("none")) {
                                            setServiceForm({ ...serviceForm, employeeIds: [] });
                                            return;
                                        }

                                        setServiceForm({
                                            ...serviceForm,
                                            employeeIds: selectedKeys
                                        });
                                    }}
                                    isDisabled={submitting}
                                    renderValue={(items) => {
                                        if (items.length === 0) {
                                            return <span className="text-gb-textSecondary">{s.pleaseSelect}</span>;
                                        }

                                        return (
                                            <div className="flex flex-wrap gap-1">
                                                {items.map((item) => (
                                                    <Chip key={item.key} size="sm" variant="flat" className="bg-[#6355E4]/10 text-[#6355E4]">
                                                        {item.textValue}
                                                    </Chip>
                                                ))}
                                            </div>
                                        );
                                    }}
                                    classNames={{
                                        trigger: "bg-[#F6F5FA] border border-[#ECEBF2]/30 hover:border-[#6355E4] data-[focus=true]:border-[#6355E4]",
                                        label: "text-gb-textSecondary",
                                        value: "text-[#1E1E1E]",
                                    }}
                                >
                                    {employeeOptions.map((emp) => (
                                        <SelectItem key={emp.id} textValue={emp.role ? `${emp.name} - ${emp.role}` : emp.name}>
                                            {emp.role ? `${emp.name} - ${emp.role}` : emp.name}
                                        </SelectItem>
                                    ))}
                                </Select>
                            </div>
                        </ModalBody>

                        <ModalFooter className="gap-2">
                            <Button
                                variant="flat"
                                className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold"
                                onPress={onClose}
                                isDisabled={submitting}
                                startContent={<X size={14} />}
                            >
                                {t.cancel}
                            </Button>
                            <Button
                                className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                                onPress={onSave}
                                isLoading={submitting}
                                startContent={!submitting && <Save size={14} />}
                            >
                                {modalMode === "edit" ? t.save : s.createBtn}
                            </Button>
                        </ModalFooter>
                    </>
                )}
            </ModalContent>
        </Modal>
    );
}

// Category Modal Component
function CategoryModals({
    isOpen,
    modalMode,
    selectedItem,
    categoryForm,
    setCategoryForm,
    modalError,
    submitting,
    onSave,
    onClose
}: {
    isOpen: boolean;
    modalMode: ModalMode | null;
    selectedItem: AdminService | AdminServiceCategory | null;
    categoryForm: Partial<CreateCategoryData>;
    setCategoryForm: (form: any) => void;
    modalError: string | null;
    submitting: boolean;
    onSave: () => void;
    onClose: () => void;
}) {
    const { t } = useTranslation();
    const s = t.admin.servicesPage;
    const isCreateOrEdit = modalMode === "create-category" || modalMode === "edit-category";

    return (
        <Modal
            isOpen={isOpen && (modalMode === "create-category" || modalMode === "edit-category")}
            onClose={onClose}
            size="lg"
            placement="center"
            classNames={modalClassNames}
        >
            <ModalContent>
                {(onClose) => (
                    <>
                        <ModalHeader>
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#6355E4] flex items-center justify-center">
                                    {modalMode === "edit-category" ? (
                                        <Edit size={15} className="text-white" />
                                    ) : (
                                        <Plus size={15} className="text-white" />
                                    )}
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-[#1E1E1E]">
                                        {modalMode === "edit-category" ? s.categoryModalEditTitle : s.categoryModalCreateTitle}
                                    </h2>
                                    <p className="text-xs text-gb-textSecondary">
                                        {modalMode === "edit-category"
                                            ? s.categoryModalEditSubtitle
                                            : s.categoryModalCreateSubtitle}
                                    </p>
                                </div>
                            </div>
                        </ModalHeader>

                        <ModalBody>
                            <div className="space-y-4">
                                {modalError && (
                                    <div className="flex items-center gap-2 p-3 bg-red-50 rounded-xl border border-red-200 text-red-600 text-sm">
                                        <AlertCircle size={14} /> {modalError}
                                    </div>
                                )}

                                <Input
                                    label={t.admin.name}
                                    placeholder={s.categoryPlaceholderName}
                                    value={categoryForm.name || ""}
                                    onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                                    isRequired
                                    isDisabled={submitting}
                                    classNames={inputClassNames}
                                />

                                <Textarea
                                    label={t.admin.description}
                                    placeholder={s.categoryDescPlaceholder}
                                    value={categoryForm.description || ""}
                                    onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                                    isDisabled={submitting}
                                    classNames={inputClassNames}
                                />

                                <Input
                                    label={s.displayOrderFieldLabel}
                                    type="number"
                                    min={0}
                                    value={categoryForm.displayOrder?.toString() || "0"}
                                    onChange={(e) => setCategoryForm({ ...categoryForm, displayOrder: parseInt(e.target.value) })}
                                    isDisabled={submitting}
                                    classNames={inputClassNames}
                                />
                            </div>
                        </ModalBody>

                        <ModalFooter className="gap-2">
                            <Button
                                variant="flat"
                                className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold"
                                onPress={onClose}
                                isDisabled={submitting}
                                startContent={<X size={14} />}
                            >
                                {t.cancel}
                            </Button>
                            <Button
                                className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                                onPress={onSave}
                                isLoading={submitting}
                                startContent={!submitting && <Save size={14} />}
                            >
                                {modalMode === "edit-category" ? t.save : s.createBtn}
                            </Button>
                        </ModalFooter>
                    </>
                )}
            </ModalContent>
        </Modal>
    );
}

// View Modals Component
function ViewModals({
    isOpen,
    modalMode,
    selectedItem,
    categories,
    employees,
    services,
    tenantCurrency,
    onClose,
    onEdit
}: {
    isOpen: boolean;
    modalMode: ModalMode | null;
    selectedItem: AdminService | AdminServiceCategory | null;
    categories: AdminServiceCategory[];
    employees: EmployeeForAssignment[];
    services: AdminService[];
    tenantCurrency: string;
    onClose: () => void;
    onEdit: () => void;
}) {
    const { t } = useTranslation();
    const s = t.admin.servicesPage;
    const [hasClosed, setHasClosed] = useState(false);
    const isView = modalMode === "view" || modalMode === "view-category";
    const isService = modalMode === "view" && selectedItem && 'categoryId' in selectedItem;
    const isCategory = modalMode === "view-category" && selectedItem && 'services' in selectedItem;

    useEffect(() => {
        if (isOpen) setHasClosed(false);
    }, [isOpen, selectedItem]);

    const handleClose = () => {
        setHasClosed(true);
        // Call onClose after a tiny delay to ensure state updates
        setTimeout(() => {
            onClose();
        }, 10);
    };

    if (!isView || !selectedItem) return null;

    // If we've closed, don't render anything
    if (hasClosed) return null;

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            size="2xl"
            scrollBehavior="inside"
            classNames={modalClassNames}
        >
            <ModalContent>
                {() => (
                    <>
                        <ModalHeader>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-[#6355E4] flex items-center justify-center">
                                    {isService ? <Scissors size={18} className="text-white" /> : <Tag size={18} className="text-white" />}
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-[#1E1E1E]">
                                        {isService ? s.serviceDetailsTitle : s.categoryDetailsTitle}
                                    </h2>
                                    <p className="text-xs text-gb-textSecondary">
                                        {isService ? (selectedItem as AdminService).name : (selectedItem as AdminServiceCategory).name}
                                    </p>
                                </div>
                            </div>
                        </ModalHeader>

                        <ModalBody>
                            {isService ? (
                                <ServiceViewContent
                                    service={selectedItem as AdminService}
                                    categories={categories}
                                    employees={employees}
                                    tenantCurrency={tenantCurrency}
                                />
                            ) : (
                                <CategoryViewContent
                                    category={selectedItem as AdminServiceCategory}
                                    services={services}
                                    tenantCurrency={tenantCurrency}
                                />
                            )}
                        </ModalBody>

                        <ModalFooter>
                            <Button
                                variant="flat"
                                className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold"
                                onPress={handleClose}
                                startContent={<X size={14} />}
                            >
                                {t.close}
                            </Button>
                            <Button
                                className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                                onPress={() => {
                                    setHasClosed(true);
                                    setTimeout(() => {
                                        onClose();
                                        setTimeout(() => onEdit(), 50);
                                    }, 10);
                                }}
                                startContent={<Edit size={14} />}
                            >
                                {t.admin.edit}
                            </Button>
                        </ModalFooter>
                    </>
                )}
            </ModalContent>
        </Modal>
    );
}
// Service View Content
function ServiceViewContent({ service, categories, employees, tenantCurrency }: { service: AdminService; categories: AdminServiceCategory[]; employees: EmployeeForAssignment[]; tenantCurrency: string }) {
    const { t } = useTranslation();
    const s = t.admin.servicesPage;
    const category = categories.find(c => c.id === service.categoryId);

    return (
        <div className="space-y-4">
            {/* Basic Info */}
            <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                <h3 className="font-semibold text-[#1E1E1E] text-sm mb-3">{s.basicDataTitle}</h3>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <p className="text-xs text-gb-textSecondary">{t.admin.name}</p>
                        <p className="text-sm font-medium text-[#1E1E1E]">{service.name}</p>
                    </div>
                    <div>
                        <p className="text-xs text-gb-textSecondary">{s.locationLabel}</p>
                        <p className="text-sm font-medium text-[#1E1E1E]">{service.locationName || s.defaultLocationFallback}</p>
                    </div>
                    <div>
                        <p className="text-xs text-gb-textSecondary">{t.admin.status}</p>
                        <Chip
                            size="sm"
                            variant="flat"
                            className={service.isActive ? "bg-green-100 text-green-700 mt-1" : "bg-red-100 text-red-700 mt-1"}
                        >
                            {service.isActive ? t.admin.active : t.admin.inactive}
                        </Chip>
                    </div>
                </div>
            </div>

            {/* Description */}
            {service.description && (
                <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                    <h3 className="font-semibold text-[#1E1E1E] text-sm mb-2">{t.admin.description}</h3>
                    <p className="text-sm text-[#1E1E1E]">{service.description}</p>
                </div>
            )}

            {/* Service Details */}
            <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                <h3 className="font-semibold text-[#1E1E1E] text-sm mb-3">{s.serviceDetailsSectionTitle}</h3>
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white p-3 rounded-lg">
                        <p className="text-xs text-gb-textSecondary">{s.durationMinutesLabel}</p>
                        <p className="text-base font-bold text-[#6355E4]">{service.durationMinutes} {t.admin.durationUnits.minShort}</p>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                        <p className="text-xs text-gb-textSecondary">{t.admin.price}</p>
                        <p className="text-base font-bold text-[#6355E4]">{formatPrice(service.price, service.currency)}</p>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                        <p className="text-xs text-gb-textSecondary">{s.order}</p>
                        <p className="text-sm font-semibold text-[#1E1E1E]">{service.displayOrder}</p>
                    </div>
                </div>
            </div>

            <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                <h3 className="font-semibold text-[#1E1E1E] text-sm mb-3">{s.assignmentSectionTitle}</h3>
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white p-3 rounded-lg">
                        <p className="text-xs text-gb-textSecondary">{s.category}</p>
                        <p className="text-sm font-semibold text-[#1E1E1E]">{category?.name || "—"}</p>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                        <p className="text-xs text-gb-textSecondary">{t.admin.employees}</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                            {service.assignedEmployees && service.assignedEmployees.length > 0 ? (
                                service.assignedEmployees.map(emp => (
                                    <Chip key={emp.id} size="sm" variant="flat" className="bg-[#6355E4]/10 text-[#6355E4]">
                                        {emp.name}
                                    </Chip>
                                ))
                            ) : (
                                <p className="text-sm font-semibold text-[#1E1E1E]">—</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// Category View Content
function CategoryViewContent({ category, services, tenantCurrency }: { category: AdminServiceCategory; services: AdminService[]; tenantCurrency: string }) {
    const { t } = useTranslation();
    const s = t.admin.servicesPage;
    const categoryServices = services.filter(svc => svc.categoryId === category.id);

    return (
        <div className="space-y-4">
            {/* Basic Info */}
            <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                <h3 className="font-semibold text-[#1E1E1E] text-sm mb-3">{s.basicDataTitle}</h3>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <p className="text-xs text-gb-textSecondary">{t.admin.name}</p>
                        <p className="text-sm font-medium text-[#1E1E1E]">{category.name}</p>
                    </div>
                    <div>
                        <p className="text-xs text-gb-textSecondary">{t.admin.status}</p>
                        <Chip
                            size="sm"
                            variant="flat"
                            className={category.isActive ? "bg-green-100 text-green-700 mt-1" : "bg-red-100 text-red-700 mt-1"}
                        >
                            {category.isActive ? t.admin.active : t.admin.inactive}
                        </Chip>
                    </div>
                </div>
            </div>

            {/* Description */}
            {category.description && (
                <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                    <h3 className="font-semibold text-[#1E1E1E] text-sm mb-2">{t.admin.description}</h3>
                    <p className="text-sm text-[#1E1E1E]">{category.description}</p>
                </div>
            )}

            {/* Category Details */}
            <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                <h3 className="font-semibold text-[#1E1E1E] text-sm mb-3">{s.categoryDetailsSectionTitle}</h3>
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white p-3 rounded-lg">
                        <p className="text-xs text-gb-textSecondary">{s.order}</p>
                        <p className="text-base font-bold text-[#1E1E1E]">{category.displayOrder}</p>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                        <p className="text-xs text-gb-textSecondary">{s.servicesInCategoryTitle}</p>
                        <p className="text-base font-bold text-[#6355E4]">{categoryServices.length}</p>
                    </div>
                </div>
            </div>

            {/* Services in this category */}
            {categoryServices.length > 0 && (
                <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                    <h3 className="font-semibold text-[#1E1E1E] text-sm mb-3">{s.servicesInCategoryTitle}</h3>
                    <div className="space-y-2">
                        {categoryServices.slice(0, 5).map((service) => (
                            <div key={service.id} className="bg-white p-3 rounded-lg border border-[#ECEBF2]/20">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <p className="font-semibold text-[#1E1E1E] text-sm">{service.name}</p>
                                        <p className="text-xs text-gb-textSecondary mt-1">
                                            {service.durationMinutes} {t.admin.durationUnits.minShort} · {formatPrice(service.price, service.currency)}
                                        </p>
                                    </div>
                                    <Chip
                                        size="sm"
                                        variant="flat"
                                        className={service.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}
                                    >
                                        {service.isActive ? t.admin.active : t.admin.inactive}
                                    </Chip>
                                </div>
                            </div>
                        ))}
                        {categoryServices.length > 5 && (
                            <p className="text-xs text-gb-textSecondary text-center mt-2">
                                {fillTemplate(s.moreServicesInCategoryTemplate, { count: categoryServices.length - 5 })}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

// Assignment Modal Content
function AssignmentModalContent({
    employee,
    services,
    selectedServices,
    setSelectedServices,
    onAssign,
    onClose,
    submitting,
    tenantCurrency
}: {
    employee: EmployeeForAssignment;
    services: AdminService[];
    selectedServices: Set<string>;
    setSelectedServices: (services: Set<string>) => void;
    onAssign: () => void;
    onClose: () => void;
    submitting: boolean;
    tenantCurrency: string;
}) {
    const { t } = useTranslation();
    const s = t.admin.servicesPage;
    const [searchTerm, setSearchTerm] = useState("");

    const filteredServices = services.filter(svc =>
        svc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        svc.categoryName.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const toggleService = (serviceId: string) => {
        const newSet = new Set(selectedServices);
        if (newSet.has(serviceId)) {
            newSet.delete(serviceId);
        } else {
            newSet.add(serviceId);
        }
        setSelectedServices(newSet);
    };

    const selectAll = () => {
        setSelectedServices(new Set(filteredServices.map(svc => svc.id)));
    };

    const deselectAll = () => {
        setSelectedServices(new Set());
    };

    return (
        <div className="space-y-4">
            <div className="mb-4">
                <Input
                    placeholder={s.searchServicesDurchsuchen}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    startContent={<Search size={18} className="text-gb-textSecondary" />}
                    classNames={inputClassNames}
                />
            </div>

            <div className="flex justify-between items-center mb-4">
                <p className="text-sm text-gb-textSecondary">
                    {fillTemplate(s.selectedOfTotalTemplate, { selected: selectedServices.size, total: filteredServices.length })}
                </p>
                <div className="flex gap-2">
                    <Button
                        size="sm"
                        variant="flat"
                        className="bg-[#F6F5FA] text-[#1E1E1E]"
                        onPress={selectAll}
                        isDisabled={submitting}
                    >
                        {s.selectAll}
                    </Button>
                    <Button
                        size="sm"
                        variant="flat"
                        className="bg-[#F6F5FA] text-[#1E1E1E]"
                        onPress={deselectAll}
                        isDisabled={submitting}
                    >
                        {s.deselectAll}
                    </Button>
                </div>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto mb-6">
                {filteredServices.map((service) => (
                    <Card
                        key={service.id}
                        isPressable
                        onPress={() => toggleService(service.id)}
                        className={`w-full transition-all cursor-pointer ${selectedServices.has(service.id)
                            ? "ring-2 ring-[#6355E4] ring-offset-2"
                            : "hover:ring-2 hover:ring-[#6355E4]/30 hover:ring-offset-1"
                            }`}
                    >
                        <CardBody className="p-3">
                            <div className="flex items-center gap-3">
                                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${selectedServices.has(service.id)
                                    ? "bg-[#6355E4] border-[#6355E4]"
                                    : "border-[#8A8A8A]"
                                    }`}>
                                    {selectedServices.has(service.id) && (
                                        <Check size={14} className="text-white" />
                                    )}
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-semibold text-[#1E1E1E] text-sm">
                                        {service.name}
                                    </h4>
                                    <p className="text-xs text-gb-textSecondary">
                                        {service.categoryName} · {service.durationMinutes} {t.admin.durationUnits.minShort} · {formatPrice(service.price, service.currency)}
                                    </p>
                                </div>
                            </div>
                        </CardBody>
                    </Card>
                ))}
            </div>

            <div className="flex justify-end gap-3">
                <Button
                    variant="flat"
                    className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold"
                    onPress={onClose}
                    startContent={<X size={14} />}
                    isDisabled={submitting}
                >
                    {t.cancel}
                </Button>
                <Button
                    className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                    onPress={onAssign}
                    startContent={!submitting && <Save size={14} />}
                    isLoading={submitting}
                >
                    {s.saveAssignmentBtn}
                </Button>
            </div>
        </div>
    );
}

// Delete Modal Component
function DeleteModal({
    isOpen,
    selectedItem,
    submitting,
    deleteError,
    onConfirm,
    onClose
}: {
    isOpen: boolean;
    selectedItem: AdminService | AdminServiceCategory | null;
    submitting: boolean;
    deleteError?: string | null;
    onConfirm: () => void;
    onClose: () => void;
}) {
    const { t } = useTranslation();
    const s = t.admin.servicesPage;
    const isService = selectedItem && 'categoryId' in selectedItem;
    const isCategory = selectedItem && 'services' in selectedItem;

    const title = isService ? s.deleteServiceTitle : isCategory ? s.deleteCategoryTitle : t.admin.delete;
    const name = selectedItem?.name || "";
    
    // For services - check if there are employee assignments
    const hasEmployeeAssignments = isService && (selectedItem as AdminService).assignedEmployees?.length > 0;
    const employeeCount = isService ? (selectedItem as AdminService).assignedEmployees?.length || 0 : 0;
    
    // For categories - check if there are services
    const hasServices = isCategory && (selectedItem as AdminServiceCategory).services.length > 0;
    const servicesCount = isCategory ? (selectedItem as AdminServiceCategory).services.length : 0;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            size="lg"
            placement="center"
            classNames={modalClassNames}
        >
            <ModalContent>
                {(onModalClose) => (
                    <>
                        <ModalHeader>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-red-500 flex items-center justify-center">
                                    <AlertCircle size={20} className="text-white" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-[#1E1E1E]">{title}</h2>
                                    <p className="text-xs text-gb-textSecondary">{name}</p>
                                </div>
                            </div>
                        </ModalHeader>

                        <ModalBody>
                            <div className="space-y-4">
                                {/* Warning Message */}
                                <div className="bg-red-50 p-4 rounded-xl border border-red-200">
                                    <p className="text-sm text-red-700 flex items-start gap-2">
                                        <AlertCircle size={16} className="shrink-0 mt-0.5" />
                                        <span>
                                            {isService ? s.deleteWarningService : s.deleteWarningCategory}
                                        </span>
                                    </p>
                                </div>

                                {/* Item Info */}
                                <div className="bg-[#F6F5FA] p-4 rounded-xl border border-[#ECEBF2]/30">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-[#6355E4] flex items-center justify-center text-white font-bold shrink-0">
                                            {name.charAt(0)}
                                        </div>
                                        <div>
                                            <p className="font-semibold text-[#1E1E1E]">{name}</p>
                                            <p className="text-xs text-gb-textSecondary">
                                                {isService ? t.admin.service : s.category}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Impact Warning for Services with Employee Assignments */}
                                {isService && hasEmployeeAssignments && (
                                    <div className="bg-amber-50 p-4 rounded-xl border border-amber-200">
                                        <p className="text-sm text-amber-700 flex items-start gap-2 mb-3">
                                            <AlertCircle size={16} className="shrink-0 mt-0.5" />
                                            <span className="font-semibold">{s.followingDataWillBeDeleted}</span>
                                        </p>

                                        <div className="space-y-2 pl-7">
                                            {hasEmployeeAssignments && (
                                                <div className="flex items-center gap-2 text-sm text-amber-700">
                                                    <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                                                    <span>
                                                        {fillTemplate(employeeCount === 1 ? s.employeeAssignmentCount_one : s.employeeAssignmentCount_other, { count: employeeCount })}
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        <p className="text-sm text-amber-700 mt-3 pt-2 border-t border-amber-200">
                                            {s.deleteServiceCascadeNote}
                                        </p>
                                    </div>
                                )}

                                {/* Simple warning for Services without assignments */}
                                {isService && !hasEmployeeAssignments && (
                                    <div className="bg-amber-50 p-4 rounded-xl border border-amber-200">
                                        <p className="text-sm text-amber-700 flex items-start gap-2">
                                            <AlertCircle size={16} className="shrink-0 mt-0.5" />
                                            <span>
                                                {s.deleteServiceSimpleNote}
                                            </span>
                                        </p>
                                    </div>
                                )}

                                {/* Impact Warning for Categories with Services */}
                                {isCategory && hasServices && (
                                    <div className="bg-amber-50 p-4 rounded-xl border border-amber-200">
                                        <p className="text-sm text-amber-700 flex items-start gap-2">
                                            <AlertCircle size={16} className="shrink-0 mt-0.5" />
                                            <span>
                                                {fillTemplate(s.deleteCategoryImpactTemplate, { count: servicesCount })}
                                            </span>
                                        </p>
                                    </div>
                                )}

                                {/* Backend error (e.g. future bookings exist) */}
                                {deleteError && (
                                    <div className="bg-red-50 p-4 rounded-xl border border-red-300">
                                        <p className="text-sm text-red-700 flex items-start gap-2">
                                            <AlertCircle size={16} className="shrink-0 mt-0.5" />
                                            <span>{deleteError}</span>
                                        </p>
                                    </div>
                                )}
                            </div>
                        </ModalBody>

                        <ModalFooter>
                            <Button
                                variant="flat"
                                className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold"
                                onPress={onModalClose}
                                isDisabled={submitting}
                                startContent={<X size={14} />}
                            >
                                {t.cancel}
                            </Button>

                            {/* Show delete button for services even with assignments (cascade delete) */}
                            {isService && (
                                <Button
                                    className="bg-gradient-to-r from-red-500 to-red-600 text-white font-semibold shadow-lg shadow-red-500/20"
                                    onPress={onConfirm}
                                    isLoading={submitting}
                                    startContent={!submitting && <Trash2 size={14} />}
                                >
                                    {hasEmployeeAssignments
                                        ? s.deleteAnyway
                                        : s.deleteFinal}
                                </Button>
                            )}

                            {/* Show delete button for categories only if no services */}
                            {isCategory && !hasServices && (
                                <Button
                                    className="bg-gradient-to-r from-red-500 to-red-600 text-white font-semibold shadow-lg shadow-red-500/20"
                                    onPress={onConfirm}
                                    isLoading={submitting}
                                    startContent={!submitting && <Trash2 size={14} />}
                                >
                                    {s.deleteFinal}
                                </Button>
                            )}
                        </ModalFooter>
                    </>
                )}
            </ModalContent>
        </Modal>
    );
}
