// app/admin/bookings/page.tsx
"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { InspirationPanel } from "@/components/admin/bookings/InspirationPanel";
import { NoShowProtectionInfo } from "@/components/admin/bookings/NoShowProtectionInfo";
import { HAIR_LENGTH_LABELS, type HairLengthKey } from "@/lib/api/hairLength";
import { ColorRecordPanel } from "@/components/admin/color/ColorRecordPanel";
import { CustomerHistoryChip } from "@/components/admin/customers/CustomerHistoryChip";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardBody } from "@nextui-org/card";
import { Input } from "@nextui-org/input";
import { Button } from "@nextui-org/button";
import { Select, SelectItem } from "@nextui-org/select";
import { Chip } from "@nextui-org/chip";
import { Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, useDisclosure } from "@nextui-org/modal";
import { Textarea } from "@nextui-org/input";
import { Spinner } from "@nextui-org/spinner";
import { Popover, PopoverContent, PopoverTrigger } from "@nextui-org/react";
import {
  Search, ChevronLeft, ChevronRight, Edit, Filter, X, Calendar, CheckCircle,
  Trash2, AlertTriangle, Plus, Clock, User, Phone, Mail, Ban, Scissors, ChevronRight as ChevronRightIcon,
  Save, Check, Download, Send, CheckCircle2
} from "lucide-react";
import moment from "moment";
import { AdminAddOnPicker } from "@/components/admin/AdminAddOnPicker";

import {
  getBookings, updateBookingStatus, deleteBooking, getServices, createManualBooking,
  resendConfirmation, getBookingsExportUrl,
  type BookingListItem, type BookingFilter, type Service, type CreateManualBookingDto,
  type ManualBookingResponse,
  getServicesByEmployee,
  checkEmailConflict
} from "@/lib/api/admin";
import { isStatusTransitionAllowed } from "@/lib/utils/bookingStatusTransitions";
import { IntakeFormAnswersPanel } from "@/components/admin/bookings/IntakeFormAnswersPanel";
import { BookingPackagePanel } from "@/components/admin/bookings/BookingPackagePanel";
import { treatmentPackagesApi } from "@/lib/api/treatmentPackages";
import { getAvailability, getEmployees, type TimeSlot, type Employee } from "@/lib/api/booking";
import { useAuth } from "@/lib/contexts/AuthContext";
import { getAccessToken } from "@/lib/auth/storage";
import { useConfirm } from "@/components/ConfirmDialog";
import { formatPrice } from "@/lib/utils/currency";
import { useTranslation, fillTemplate } from "@/lib/i18n/LanguageContext";
import type { Translations } from "@/lib/i18n/translations";

const modalClassNames = {
  base: "bg-white border border-[#ECEBF2]/30 shadow-2xl",
  header: "border-b border-[#ECEBF2]/20 bg-gradient-to-r from-[#F6F5FA] to-white",
  footer: "border-t border-[#ECEBF2]/20",
  body: "py-5",
};

const manualBookingModalClassNames = {
  base: "bg-white border border-[#ECEBF2]/30 shadow-2xl",
  header: "border-b border-[#ECEBF2]/20 bg-gradient-to-r from-[#F6F5FA] to-white",
  footer: "border-t border-[#ECEBF2]/20 bg-[#F6F5FA]/30",
  body: "py-4"
};

export default function AdminBookingsPage() {
  const { user, employee, hasRole, isEmployee, isTenantAdmin, loading: authLoading } = useAuth();
  const { t, lang } = useTranslation();
  const isAdmin = hasRole(['Admin', 'Owner', 'TenantAdmin']) || isTenantAdmin;

  const [bookings, setBookings] = useState<BookingListItem[]>([]);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [services, setServices] = useState<Service[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [loading, setLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  // "Termin buchen" for a treatment package (dashboard / Kundenkartei → ?bookPackage=<id>):
  // customer + service are fixed by the package; the server books for the package's customer.
  const [packageBooking, setPackageBooking] = useState<{
    id: string; name: string; customerName: string; serviceId: string; serviceName: string;
  } | null>(null);
  const [createdBooking, setCreatedBooking] = useState<ManualBookingResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [filter, setFilter] = useState<BookingFilter>({ page: 1, pageSize: 20 });
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const { isOpen: isStatusModalOpen, onOpen: onStatusModalOpen, onClose: onStatusModalClose } = useDisclosure();
  const { isOpen: isDeleteModalOpen, onOpen: onDeleteModalOpen, onClose: onDeleteModalClose } = useDisclosure();
  const { isOpen: isManualBookingModalOpen, onOpen: onManualBookingModalOpen, onClose: onManualBookingModalClose } = useDisclosure();

  const [selectedBooking, setSelectedBooking] = useState<BookingListItem | null>(null);
  const [newStatus, setNewStatus] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [updating, setUpdating] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");

  // Add new state for booking details
  const [selectedBookingDetails, setSelectedBookingDetails] = useState<BookingListItem | null>(null);
  const { isOpen: isBookingDetailsModalOpen, onOpen: onBookingDetailsModalOpen, onClose: onBookingDetailsModalClose } = useDisclosure();
  const [isEditMode, setIsEditMode] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [slotsMessage, setSlotsMessage] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");
  const [isServicePopoverOpen, setIsServicePopoverOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  // In AdminBookingsPage component, add these states
  const [employeeServices, setEmployeeServices] = useState<Service[]>([]);
  const [loadingEmployeeServices, setLoadingEmployeeServices] = useState(false);

  // Add function to load services when employee changes
  const loadServicesForEmployee = useCallback(async (employeeId: string) => {
    if (!employeeId) return;

    setLoadingEmployeeServices(true);
    try {
      const data = await getServicesByEmployee(employeeId);
      setEmployeeServices(data);
    } catch (error) {
      /* silent */
      setEmployeeServices([]);
    } finally {
      setLoadingEmployeeServices(false);
    }
  }, []);

  const handleEmployeeSelect = (employeeId: string) => {
    setSelectedEmployeeId(employeeId);
    setBookingForm(prev => ({ ...prev, serviceId: packageBooking ? packageBooking.serviceId : '' }));
    loadServicesForEmployee(employeeId);
  };

  // Kombi-Termin: further services in the same appointment (AdminAddOnPicker).
  const [manualExtras, setManualExtras] = useState<string[]>([]);
  const [bookingForm, setBookingForm] = useState<{
    serviceId: string;
    bookingDate: string;
    startTime: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    customerNotes: string;
    voucherCode: string;
  }>({
    serviceId: '',
    bookingDate: moment().format('YYYY-MM-DD'),
    startTime: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    customerNotes: '',
    voucherCode: '',
  });

  const { confirm, dialog: confirmDialog } = useConfirm();

  function openBookingDetails(booking: BookingListItem) {
    setSelectedBookingDetails(booking);
    setIsEditMode(false);
    setResendSuccess(false);
    onBookingDetailsModalOpen();
  }

  function openBookingEdit(booking: BookingListItem) {
    setSelectedBookingDetails(booking);
    setIsEditMode(true);
    // Pre-fill form data if needed
    onBookingDetailsModalOpen();
  }

  const loadEmployees = useCallback(async () => {
    try {
      const data = await getEmployees();
      setEmployees(data);
      if (data.length > 0) {
        setSelectedEmployeeId(data[0].id);
        await loadServicesForEmployee(data[0].id);
      }
    } catch (err) {
      /* silent */
    } finally {
      setLoadingEmployees(false);
    }
  }, [loadServicesForEmployee]);

  const loadServices = useCallback(async () => {
    try {
      const data = await getServices();
      setServices(data);
    } catch (error) {
      /* silent */
    }
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      // Employees only see their own bookings
      const effectiveFilter = isEmployee && user?.id
        ? { ...filter, employeeId: user.id }
        : filter;
      const response = await getBookings(effectiveFilter);
      setBookings(response.items);
      setTotalPages(response.totalPages);
      setCurrentPage(response.page);
      setTotalCount(response.totalCount);
      setSessionExpired(false);
    } catch (err: any) {
      // A 401 here is an expired session, not "no bookings" — the global axios
      // interceptor also redirects, but only after a 2.5s toast; show this immediately
      // instead of the misleading empty-state while that's pending.
      if (err?.response?.status === 401) setSessionExpired(true);
    } finally {
      setLoading(false);
    }
  }, [filter, isEmployee, user?.id]);

  const loadAvailableSlots = useCallback(async () => {
    if (!bookingForm.serviceId || !bookingForm.bookingDate || !selectedEmployeeId) {
      setAvailableSlots([]);
      setSlotsMessage(null);
      return;
    }

    try {
      setLoadingSlots(true);
      // Pass employeeId to getAvailability
      const data = await getAvailability(bookingForm.serviceId, bookingForm.bookingDate, selectedEmployeeId, undefined, undefined, undefined, manualExtras);
      const available = data.availableSlots?.filter(slot => slot.isAvailable) || [];
      setAvailableSlots(available);
      setSlotsMessage(available.length === 0 ? (data.message ?? null) : null);

      if (bookingForm.startTime) {
        const isStillAvailable = available.some(slot => slot.startTime === bookingForm.startTime);
        if (!isStillAvailable) setBookingForm(prev => ({ ...prev, startTime: '' }));
      }
    } catch {
      setAvailableSlots([]);
      setSlotsMessage(null);
    } finally {
      setLoadingSlots(false);
    }
  }, [bookingForm.bookingDate, bookingForm.serviceId, bookingForm.startTime, selectedEmployeeId, manualExtras]);

  // Deep link "Termin buchen" for a treatment package.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('bookPackage');
    if (!id) return;
    window.history.replaceState(null, '', '/admin/bookings');
    treatmentPackagesApi.getOne(id)
      .then(({ package: pkg, customer }) => {
        setSuccess(false);
        setCreatedBooking(null);
        setError(null);
        setPackageBooking({
          id: pkg.id, name: pkg.name, customerName: pkg.customerName,
          serviceId: pkg.serviceId, serviceName: pkg.serviceName,
        });
        setBookingForm(prev => ({
          ...prev,
          serviceId: pkg.serviceId,
          startTime: '',
          firstName: customer.firstName,
          lastName: customer.lastName,
          email: customer.email ?? '',
          phone: customer.phone ?? '',
          voucherCode: '',
        }));
        onManualBookingModalOpen();
      })
      .catch((err) => toast.error(err?.response?.data?.message ?? t.packages.errorGeneric));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Load data on mount and whenever relevant filters/user scope change.
  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  // Employees may only book for themselves. Tenant admins can choose any active employee.
  useEffect(() => {
    if (authLoading) return;

    if (isEmployee) {
      if (!user?.id) return;

      const currentEmployee: Employee = {
        id: user.id,
        name: user.name || [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username || t.admin.roleEmployee,
        role: user.role,
        specialty: user.specialty || null,
        location: user.location || null,
        isActive: true,
      };
      setEmployees([currentEmployee]);
      setSelectedEmployeeId(currentEmployee.id);
      void loadServicesForEmployee(currentEmployee.id);
      setLoadingEmployees(false);
      return;
    }

    void loadEmployees();
  }, [authLoading, isEmployee, user?.id, user?.name, user?.firstName, user?.lastName, user?.username, user?.role, user?.specialty, user?.location, loadEmployees, loadServicesForEmployee, t]);

  useEffect(() => {
    if (bookingForm.serviceId && bookingForm.bookingDate && selectedEmployeeId) {
      void loadAvailableSlots();
    } else {
      setAvailableSlots([]);
    }
  }, [bookingForm.serviceId, bookingForm.bookingDate, selectedEmployeeId, loadAvailableSlots]);

  const commitSearch = useCallback(() => {
    setFilter(prev => ({ ...prev, searchTerm: searchInput.trim() || undefined, page: 1 }));
  }, [searchInput]);

  // Searches as the admin types (debounced), instead of requiring Enter/the search button —
  // scheduled directly from the input's onChange (searchDebounceRef below) rather than from an
  // effect, so there's no dependency-array/closure subtlety to get wrong.
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      setFilter(prev => ({ ...prev, searchTerm: value.trim() || undefined, page: 1 }));
    }, 400);
  };
  useEffect(() => () => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
  }, []);

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") commitSearch();
  };

  function handleFilterChange(key: keyof BookingFilter, value: string) {
    setFilter(prev => ({ ...prev, [key]: value || undefined, page: 1 }));
  }

  function clearAllFilters() {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    setSearchInput("");
    setFilter({ page: 1, pageSize: 20 });
    setShowMobileFilters(false);
  }

  function handlePageChange(newPage: number) {
    setFilter(prev => ({ ...prev, page: newPage }));
  }

  function openStatusModal(booking: BookingListItem) {
    setSelectedBooking(booking);
    setNewStatus(booking.status);
    setAdminNotes("");
    onStatusModalOpen();
  }

  function openDeleteModal(booking: BookingListItem) {
    setSelectedBooking(booking);
    setDeleteReason("");
    onDeleteModalOpen();
  }

  const resetManualBookingForm = () => {
    setManualExtras([]);
    setPackageBooking(null);
    setSuccess(false);
    setCreatedBooking(null);
    setError(null);
    if (employees.length > 0) setSelectedEmployeeId(employees[0].id);
    setBookingForm({
      serviceId: '',
      bookingDate: moment().format('YYYY-MM-DD'),
      startTime: '',
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      customerNotes: '',
      voucherCode: '',
    });
    setAvailableSlots([]);

    if (employees.length > 0) {
      const firstEmployeeId = employees[0].id;
      setSelectedEmployeeId(firstEmployeeId);
      // Load services for the first employee immediately
      loadServicesForEmployee(firstEmployeeId);
    }
  };

  async function handleStatusUpdate() {
    if (!selectedBooking) return;
    setUpdating(true);
    try {
      await updateBookingStatus(selectedBooking.id, {
        status: newStatus,
        adminNotes: adminNotes || undefined,
      });
      await loadBookings();
      onStatusModalClose();
    } catch (err: any) {
      toast.error(t.admin.bookingsPage.updateErrorPrefix + (err.response?.data?.message || err.message));
    } finally {
      setUpdating(false);
    }
  }

  async function handleDeleteBooking() {
    if (!selectedBooking) return;

    setDeleting(true);
    try {
      await deleteBooking(selectedBooking.id, deleteReason || undefined);
      await loadBookings();
      onDeleteModalClose();
    } catch (err: any) {
      toast.error(t.admin.bookingsPage.deleteErrorPrefix + err.message);
    } finally {
      setDeleting(false);
    }
  }
  // Add these state variables
  const [showEmailConflictModal, setShowEmailConflictModal] = useState(false);
  const [conflictData, setConflictData] = useState<{
    existingName: string;
    existingEmail: string;
    bookingData: CreateManualBookingDto;
  } | null>(null);

  async function handleCreateManualBooking() {
    setError(null);

    try {
      const selectedService = employeeServices.find(s => s.id === bookingForm.serviceId) ||
        services.find(s => s.id === bookingForm.serviceId);
      if (!selectedService) throw new Error(t.admin.calendarPage.serviceNotFound);

      const availabilityCheck = await getAvailability(
        bookingForm.serviceId,
        bookingForm.bookingDate,
        selectedEmployeeId,
        undefined,
        undefined,
        undefined,
        manualExtras,
      );

      const isSlotAvailable = availabilityCheck.availableSlots?.some(
        slot => slot.startTime === bookingForm.startTime && slot.isAvailable
      );
      if (!isSlotAvailable) throw new Error(t.admin.calendarPage.slotNoLongerAvailable);

      const bookingData: CreateManualBookingDto = {
        serviceId: bookingForm.serviceId,
        bookingDate: bookingForm.bookingDate,
        startTime: bookingForm.startTime,
        firstName: bookingForm.firstName.trim(),
        lastName: bookingForm.lastName.trim(),
        email: bookingForm.email?.trim() || null,
        phone: bookingForm.phone?.trim() || null,
        customerNotes: bookingForm.customerNotes?.trim() || null,
        employeeId: selectedEmployeeId || null,
        voucherCode: bookingForm.voucherCode?.trim() || null,
        treatmentPackageId: packageBooking?.id ?? null,
        extraServiceIds: !packageBooking && manualExtras.length ? manualExtras : undefined,
      };

      // THIS IS THE KEY PART - ACTUALLY CALL checkEmailConflict
      // (skipped for package sessions: the customer is fixed by the package, not matched by email)
      if (bookingData.email && !packageBooking) {
        const conflictCheck = await checkEmailConflict(
          bookingData.email,
          bookingData.firstName,
          bookingData.lastName,
          selectedEmployeeId
        );

        if (conflictCheck.hasConflict) {
          // Show warning modal - PREVENTS booking creation
          setConflictData({
            existingName: conflictCheck.existingName!,
            existingEmail: conflictCheck.existingEmail!,
            bookingData
          });
          setShowEmailConflictModal(true);
          return; // IMPORTANT: Stop here, don't create booking
        }
      }

      // No conflict, proceed directly
      await submitBooking(bookingData);

    } catch (error: any) {
      /* silent */
      setError(error.message || t.admin.calendarPage.bookingCreateError);
    }
  }

  async function submitBooking(bookingData: CreateManualBookingDto) {
    setSubmitting(true);
    try {
      const booking = await createManualBooking(bookingData);
      setCreatedBooking(booking);
      setSuccess(true);
      await loadBookings();

      if (!booking.confirmationSent && booking.customer?.email) {
        toast.warning(t.admin.bookingsPage.createdButEmailFailed);
      }

      setTimeout(() => {
        onManualBookingModalClose();
        resetManualBookingForm();
      }, 3000);
    } catch (error: any) {
      /* silent */
      setError(error.message || t.admin.calendarPage.bookingCreateError);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConflictConfirmed() {
    if (!conflictData) return;

    // Set submitting to true to show loading state
    setSubmitting(true);

    try {
      // Now execute the booking creation with the confirmed data
      const booking = await createManualBooking(conflictData.bookingData);
      setCreatedBooking(booking);
      setSuccess(true);
      await loadBookings();

      if (!booking.confirmationSent && booking.customer?.email) {
        toast.warning(t.admin.bookingsPage.createdButEmailFailed);
      }

      // Close the conflict modal
      setShowEmailConflictModal(false);
      setConflictData(null);

      // Close the manual booking modal after success
      setTimeout(() => {
        onManualBookingModalClose();
        resetManualBookingForm();
      }, 3000);
    } catch (error: any) {
      /* silent */
      setError(error.message || t.admin.calendarPage.bookingCreateError);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendConfirmation(bookingId: string) {
    setResending(true);
    setResendSuccess(false);
    try {
      await resendConfirmation(bookingId);
      setResendSuccess(true);
      setTimeout(() => setResendSuccess(false), 3000);
    } catch (err: any) {
      toast.error(t.admin.bookingsPage.resendErrorPrefix + (err.response?.data?.message || err.message));
    } finally {
      setResending(false);
    }
  }

  async function handleExportCsv() {
    setExportLoading(true);
    try {
      const token = typeof window !== 'undefined' ? getAccessToken() : null;
      const url = getBookingsExportUrl();
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(t.admin.bookingsPage.exportFailed);
      const blob = await res.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `buchungen_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
    } catch (err: any) {
      toast.error(t.admin.bookingsPage.exportFailedPrefix + err.message);
    } finally {
      setExportLoading(false);
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Confirmed": return "success";
      case "Pending": return "warning";
      case "Completed": return "primary";
      case "Cancelled": return "danger";
      case "NoShow": return "default";
      default: return "default";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "Confirmed": return t.admin.bookingStatus.confirmed;
      case "Pending": return t.admin.bookingStatus.pending;
      case "Completed": return t.admin.bookingStatus.completed;
      case "Cancelled": return t.admin.bookingStatus.cancelled;
      case "NoShow": return t.admin.bookingStatus.noShow;
      default: return status;
    }
  };

  const statusOptions = [
    { value: "", label: t.admin.bookingsPage.allStatuses },
    { value: "Pending", label: t.admin.bookingStatus.pending },
    { value: "Confirmed", label: t.admin.bookingStatus.confirmed },
    { value: "Completed", label: t.admin.bookingStatus.completed },
    { value: "Cancelled", label: t.admin.bookingStatus.cancelled },
    { value: "NoShow", label: t.admin.bookingStatus.noShow },
  ];

  const hasActiveFilters = !!(filter.searchTerm || filter.status || filter.fromDate || filter.toDate);
  const dateLocale = lang === 'de' ? 'de-DE' : 'en-US';

  const inputClassNames = {
    input: "text-[#1E1E1E]",
    inputWrapper: "bg-white border border-[#ECEBF2]/40 hover:border-[#6355E4] data-[focus=true]:border-[#6355E4]",
    label: "text-gb-textSecondary",
  };

  const selectedService = services.find(s => s.id === bookingForm.serviceId);
  const filteredServices = services.filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const MobileBookingCard = ({ booking }: { booking: BookingListItem }) => (
    <div className="bg-white border border-[#ECEBF2]/30 rounded-xl p-4 mb-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
      <div className="flex justify-between items-start mb-3">
        <div>
          <div className="font-mono text-xs font-semibold text-gb-textSecondary">{booking.bookingNumber}</div>
          <div className="font-semibold text-[#1E1E1E] mt-0.5 flex items-center gap-1.5 flex-wrap">{booking.customerName} <CustomerHistoryChip isNew={booking.isNewCustomer} previousVisits={booking.previousVisits} />{booking.checkedInAt ? <span title="Per Check-in als angekommen markiert" className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#047857]"><CheckCircle2 size={13} /> angekommen</span> : booking.attendanceConfirmedAt && <span title="Kommt – in der Erinnerung bestätigt" className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#047857]"><CheckCircle2 size={13} /> kommt</span>}</div>
          {booking.bookingContactName && (
            <div className="text-xs text-gb-textSecondary italic">
              {fillTemplate(t.admin.bookingsPage.bookedAsTemplate, { name: booking.bookingContactName })}
            </div>
          )}
        </div>
        <Chip color={getStatusColor(booking.status)} size="sm" variant="flat">
          {getStatusLabel(booking.status)}
        </Chip>
      </div>
      <div className="text-sm text-gb-textSecondary space-y-1 mb-3">
        <div>{new Date(booking.bookingDate).toLocaleDateString(dateLocale)} · {booking.startTime} – {booking.endTime}</div>
        <div>{booking.serviceName}{booking.hairLength ? ` · ${HAIR_LENGTH_LABELS[booking.hairLength as HairLengthKey] ?? booking.hairLength}` : ""}</div>
        {booking.customerEmail
          ? <div className="break-all">{booking.customerEmail}</div>
          : <div className="flex items-center gap-1 text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full w-fit"><Mail size={11} />{t.admin.bookingsPage.noEmail}</div>
        }
      </div>
      <div className="flex items-center justify-between pt-2 border-t border-[#ECEBF2]/20">
        <div className="font-bold text-[#6355E4]">{formatPrice(booking.price, booking.currency)}</div>
        <div className="flex gap-2">
          <Button
            size="sm"
            aria-label={`${t.admin.bookingsPage.changeStatusAction}: ${booking.bookingNumber}`}
            className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold"
            startContent={<Edit size={13} />}
            onPress={() => openStatusModal(booking)}
          >

          </Button>
          <Button
            size="sm"
            variant="flat"
            aria-label={`${t.admin.delete}: ${booking.bookingNumber}`}
            className="bg-red-50 text-red-500 min-w-0 px-2"
            startContent={<Trash2 size={13} />}
            onPress={() => openDeleteModal(booking)}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F6F5FA] to-white py-6 sm:py-8 px-3 sm:px-4">
      <div className="max-w-7xl mx-auto">

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#1E1E1E]">{t.admin.bookingsPage.title}</h1>
              {totalCount > 0 && (
                <span className="bg-[#6355E4]/10 text-[#6355E4] text-sm font-semibold px-3 py-1 rounded-full">
                  {totalCount}
                </span>
              )}
            </div>
            <p className="text-sm text-gb-textSecondary">
              {isAdmin ? t.admin.bookingsPage.subtitleAdmin : t.admin.bookingsPage.subtitleOwn}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="flat"
              className="bg-white border border-[#ECEBF2]/40 text-[#6355E4] font-semibold"
              startContent={exportLoading
                ? <span className="w-4 h-4 rounded-full border-2 border-[#6355E4]/30 border-t-[#6355E4] animate-spin" />
                : <Download size={16} />}
              onPress={handleExportCsv}
              isDisabled={exportLoading}
            >
              {t.admin.bookingsPage.csvExport}
            </Button>
            <Button
              className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
              startContent={<Plus size={18} />}
              onPress={() => {
                resetManualBookingForm();
                onManualBookingModalOpen();
              }}
            >
              {t.admin.calendarPage.createBooking}
            </Button>
          </div>
        </div>

        {/* ── Desktop filter bar ─────────────────────────────────────────── */}
        <Card className="hidden md:block mb-6 border border-[#ECEBF2]/30 shadow-lg">
          <CardBody className="p-5">
            <div className="grid grid-cols-5 gap-3 items-end">
              <div className="col-span-2 flex gap-2">
                <Input
                  label={t.admin.bookingsPage.searchLabel}
                  placeholder={t.admin.bookingsPage.searchPlaceholder}
                  startContent={<Search size={16} className="text-gb-textSecondary" />}
                  value={searchInput}
                  onChange={(e) => handleSearchInputChange(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  classNames={inputClassNames}
                />
                <Button
                  aria-label={t.admin.search}
                  className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold self-end h-14 px-4"
                  onPress={commitSearch}
                >
                  <Search size={16} />
                </Button>
              </div>

              <Select
                label={t.admin.status}
                selectedKeys={filter.status ? [filter.status] : [""]}
                onChange={(e) => handleFilterChange("status", e.target.value)}
                classNames={{
                  trigger: "bg-white border border-[#ECEBF2]/40 hover:border-[#6355E4]",
                  label: "text-gb-textSecondary",
                }}
              >
                {statusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </Select>

              <Input type="date" label={t.admin.bookingsPage.fromLabel} value={filter.fromDate || ""}
                onChange={(e) => handleFilterChange("fromDate", e.target.value)} classNames={inputClassNames} />
              <Input type="date" label={t.admin.bookingsPage.toLabel} value={filter.toDate || ""}
                onChange={(e) => handleFilterChange("toDate", e.target.value)} classNames={inputClassNames} />
            </div>

            {hasActiveFilters && (
              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[#ECEBF2]/20">
                <span className="text-xs text-gb-textSecondary">{t.admin.bookingsPage.activeFiltersLabel}</span>
                {filter.searchTerm && (
                  <span className="text-xs bg-[#6355E4]/10 text-[#6355E4] px-2 py-0.5 rounded-full font-medium">
                    "{filter.searchTerm}"
                  </span>
                )}
                {filter.status && (
                  <span className="text-xs bg-[#6355E4]/10 text-[#6355E4] px-2 py-0.5 rounded-full font-medium">
                    {getStatusLabel(filter.status)}
                  </span>
                )}
                <Button size="sm" variant="flat" className="bg-red-50 text-red-500 text-xs ml-auto"
                  startContent={<X size={12} />} onPress={clearAllFilters}>
                  {t.admin.bookingsPage.resetFilters}
                </Button>
              </div>
            )}
          </CardBody>
        </Card>

        {/* Booking Details Modal */}
        <Modal
          isOpen={isBookingDetailsModalOpen}
          onClose={onBookingDetailsModalClose}
          size="2xl"
          scrollBehavior="inside"
          classNames={modalClassNames}
        >
          <ModalContent>
            {(onModalClose) => (
              <>
                <ModalHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#6355E4] flex items-center justify-center">
                      <Calendar size={18} className="text-white" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#1E1E1E]">
                        {isEditMode ? t.admin.bookingsPage.editBooking : t.admin.bookingsPage.bookingDetails}
                      </h2>
                      {selectedBookingDetails && (
                        <p className="text-xs text-gb-textSecondary">
                          {selectedBookingDetails.bookingNumber}
                        </p>
                      )}
                    </div>
                  </div>
                </ModalHeader>

                <ModalBody>
                  {selectedBookingDetails && (
                    <div className="space-y-4">
                      {/* Service Info */}
                      <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                        <h3 className="font-semibold text-[#1E1E1E] text-sm mb-3">{t.admin.service}</h3>
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-[#1E1E1E]">{selectedBookingDetails.serviceName}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <Clock size={13} className="text-[#6355E4]" />
                              <p className="text-xs text-gb-textSecondary">
                                {selectedBookingDetails.startTime} – {selectedBookingDetails.endTime}
                              </p>
                            </div>
                          </div>
                          <p className="text-xl font-bold text-[#6355E4]">
                            {formatPrice(selectedBookingDetails.price, selectedBookingDetails.currency)}
                          </p>
                        </div>
                        {selectedBookingDetails.redeemedVoucherCode && (
                          <div className="mt-3 pt-3 border-t border-[#ECEBF2]/40 space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gb-textSecondary">{fillTemplate(t.admin.bookingsPage.voucherAppliedTemplate, { code: selectedBookingDetails.redeemedVoucherCode })}</span>
                              <span className="font-semibold text-[#059669]">
                                -{formatPrice(selectedBookingDetails.voucherDiscountAmount ?? 0, selectedBookingDetails.currency)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-semibold text-[#1E1E1E]">{t.admin.bookingsPage.amountDueOnSite}</span>
                              <span className="font-bold text-[#1E1E1E]">
                                {formatPrice(Math.max(0, selectedBookingDetails.price - (selectedBookingDetails.voucherDiscountAmount ?? 0)), selectedBookingDetails.currency)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Customer Info */}
                      <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                        <h3 className="font-semibold text-[#1E1E1E] text-sm mb-3">{t.admin.customer}</h3>
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-9 h-9 rounded-full bg-[#6355E4] flex items-center justify-center text-white font-bold text-sm">
                            {selectedBookingDetails.customerName.charAt(0)}
                          </div>
                          <p className="font-medium text-[#1E1E1E]">{selectedBookingDetails.customerName}</p>
                        </div>
                        <div className="space-y-2">
                          {selectedBookingDetails.customerEmail && (
                            <div className="flex items-center gap-2">
                              <Mail size={14} className="text-[#6355E4]" />
                              <a href={`mailto:${selectedBookingDetails.customerEmail}`}
                                className="text-sm text-[#1E1E1E] hover:text-[#6355E4] break-all">
                                {selectedBookingDetails.customerEmail}
                              </a>
                            </div>
                          )}
                          {selectedBookingDetails.customerPhone && (
                            <div className="flex items-center gap-2">
                              <Phone size={14} className="text-[#6355E4]" />
                              <a href={`tel:${selectedBookingDetails.customerPhone}`}
                                className="text-sm text-[#1E1E1E] hover:text-[#6355E4]">
                                {selectedBookingDetails.customerPhone}
                              </a>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Status */}
                      <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                        <h3 className="font-semibold text-[#1E1E1E] text-sm mb-3">{t.admin.status}</h3>
                        <Chip color={getStatusColor(selectedBookingDetails.status)} size="md" variant="flat">
                          {getStatusLabel(selectedBookingDetails.status)}
                        </Chip>
                      </div>

                      {/* No-Show-Schutz: "Kommt", bestätigte Ausfallregel, Nichterscheinen bestätigen */}
                      <NoShowProtectionInfo
                        booking={selectedBookingDetails}
                        onChanged={(b) => { setSelectedBookingDetails(b); loadBookings(); }}
                      />

                      {/* Intake form answers (Agency) */}
                      <IntakeFormAnswersPanel bookingId={selectedBookingDetails.id} />

                      {/* Behandlungspaket + interne Kundennotiz */}
                      <BookingPackagePanel bookingId={selectedBookingDetails.id} refreshKey={selectedBookingDetails.status} />

                      {/* Farbkartei (nur Friseure) */}
                      <ColorRecordPanel bookingId={selectedBookingDetails.id} />

                      {/* Nails: Inspirationsfotos der Kundin */}
                      <InspirationPanel bookingId={selectedBookingDetails.id} />

                      {/* Notes */}
                      {selectedBookingDetails.customerNotes && (
                        <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                          <h3 className="font-semibold text-[#1E1E1E] text-sm mb-2">{t.admin.calendarPage.notes}</h3>
                          <p className="text-sm text-[#1E1E1E] italic">"{selectedBookingDetails.customerNotes}"</p>
                        </div>
                      )}

                      {/* Timestamps */}
                      <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                        <h3 className="font-semibold text-[#1E1E1E] text-sm mb-3">{t.admin.bookingsPage.timestamps}</h3>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-white p-3 rounded-lg">
                            <p className="text-xs text-gb-textSecondary">{t.admin.bookingsPage.createdOn}</p>
                            <p className="text-sm font-semibold text-[#1E1E1E]">
                              {moment(selectedBookingDetails.createdAt).format("DD.MM.YYYY HH:mm")}
                            </p>
                          </div>
                          <div className="bg-white p-3 rounded-lg">
                            <p className="text-xs text-gb-textSecondary">{t.admin.date}</p>
                            <p className="text-sm font-semibold text-[#1E1E1E]">
                              {moment(selectedBookingDetails.bookingDate).format("DD.MM.YYYY")}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </ModalBody>

                <ModalFooter>
                  <Button
                    variant="flat"
                    className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold"
                    startContent={<X size={14} />}
                    onPress={onModalClose}
                  >
                    {t.close}
                  </Button>
                  {!isEditMode && selectedBookingDetails?.status !== 'Cancelled' && (
                    <Button
                      variant="flat"
                      className={resendSuccess
                        ? "bg-emerald-50 text-emerald-600 border border-emerald-200 font-semibold"
                        : "bg-[#F6F5FA] text-[#6355E4] border border-[#ECEBF2]/40 font-semibold"}
                      startContent={resendSuccess
                        ? <CheckCircle size={14} />
                        : resending
                          ? <span className="w-3.5 h-3.5 rounded-full border-2 border-[#6355E4]/30 border-t-[#6355E4] animate-spin" />
                          : <Send size={14} />}
                      isDisabled={resending}
                      onPress={() => handleResendConfirmation(selectedBookingDetails!.id)}
                    >
                      {resendSuccess ? t.admin.bookingsPage.sent : t.admin.bookingsPage.resendConfirmation}
                    </Button>
                  )}
                  {!isEditMode && (
                    <Button
                      className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                      onPress={() => openStatusModal(selectedBookingDetails!)}
                    >
                      <Edit size={14} className="mr-2" />
                      {t.admin.bookingsPage.changeStatus}
                    </Button>
                  )}
                </ModalFooter>
              </>
            )}
          </ModalContent>
        </Modal>

        {/* Email Conflict Warning Modal */}
        <Modal
          isOpen={showEmailConflictModal}
          onClose={() => {
            setShowEmailConflictModal(false);
            setConflictData(null);
          }}
          size="md"
          placement="center"
          classNames={modalClassNames}
        >
          <ModalContent>
            {(onModalClose) => (
              <>
                <ModalHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center">
                      <AlertTriangle size={18} className="text-white" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#1E1E1E]">{t.admin.bookingsPage.customerAlreadyExists}</h2>
                    </div>
                  </div>
                </ModalHeader>

                <ModalBody>
                  {conflictData && (
                    <div className="space-y-4">
                      <div className="bg-amber-50 p-4 rounded-xl border border-amber-200">
                        <p className="text-sm text-amber-700">
                          {fillTemplate(t.admin.bookingsPage.emailConflictTemplate, {
                            email: conflictData.existingEmail,
                            name: conflictData.existingName,
                            employee: employees.find(e => e.id === selectedEmployeeId)?.name || '',
                          })}
                        </p>

                      </div>

                      <div className="bg-[#F6F5FA] p-4 rounded-xl border border-[#ECEBF2]/30">
                        <p className="text-sm text-[#1E1E1E] font-medium mb-3">{t.admin.bookingsPage.whatHappensNow}</p>
                        <ul className="text-sm text-gb-textSecondary space-y-3">
                          <li className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#6355E4] mt-1.5"></span>
                            <span>
                              {fillTemplate(t.admin.bookingsPage.nameWillChangeTemplate, {
                                oldName: conflictData.existingName,
                                newName: `${conflictData.bookingData.firstName} ${conflictData.bookingData.lastName}`,
                              })}
                            </span>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#6355E4] mt-1.5"></span>
                            <span>
                              {t.admin.bookingsPage.affectsAllBookings}
                            </span>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#6355E4] mt-1.5"></span>
                            <span>
                              {t.admin.bookingsPage.bookingWillUseNewData}
                            </span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  )}
                </ModalBody>

                <ModalFooter className="gap-2">
                  <Button
                    variant="flat"
                    className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold"
                    onPress={() => {
                      setShowEmailConflictModal(false);
                      setConflictData(null);
                    }}
                    startContent={<X size={14} />}
                  >
                    {t.cancel}
                  </Button>
                  <Button
                    className="bg-gradient-to-r from-amber-500 to-amber-600 text-white font-semibold shadow-lg shadow-amber-500/20"
                    onPress={handleConflictConfirmed}
                    isLoading={submitting}
                    startContent={<Check size={14} />}
                  >
                    {t.admin.bookingsPage.proceedAnyway}
                  </Button>
                </ModalFooter>
              </>
            )}
          </ModalContent>
        </Modal>

        {/* ── Mobile filters ─────────────────────────────────────────────── */}
        <div className="md:hidden mb-4 space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder={t.admin.bookingsPage.searchLabel + "..."}
              startContent={<Search size={16} className="text-gb-textSecondary" />}
              value={searchInput}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/40" }}
              className="flex-1"
            />
            <Button className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold" aria-label={t.admin.search} onPress={commitSearch}>
              <Search size={16} />
            </Button>
            <Button variant="flat" className="bg-[#F6F5FA] text-[#1E1E1E]"
              startContent={<Filter size={16} />} onPress={() => setShowMobileFilters(!showMobileFilters)}>
              {t.admin.filter}
            </Button>
          </div>

          {showMobileFilters && (
            <Card className="border border-[#ECEBF2]/30">
              <CardBody className="p-4 space-y-3">
                <Select label={t.admin.status} selectedKeys={filter.status ? [filter.status] : [""]}
                  onChange={(e) => handleFilterChange("status", e.target.value)} size="sm">
                  {statusOptions.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </Select>
                <Input type="date" label={t.admin.calendarPage.fromDate} value={filter.fromDate || ""}
                  onChange={(e) => handleFilterChange("fromDate", e.target.value)} size="sm" />
                <Input type="date" label={t.admin.calendarPage.toDate} value={filter.toDate || ""}
                  onChange={(e) => handleFilterChange("toDate", e.target.value)} size="sm" />
                {hasActiveFilters && (
                  <Button size="sm" variant="flat" className="bg-red-50 text-red-500 w-full"
                    startContent={<X size={14} />} onPress={clearAllFilters}>
                    {t.admin.bookingsPage.resetAllFilters}
                  </Button>
                )}
              </CardBody>
            </Card>
          )}
        </div>

        {/* ── Bookings table ─────────────────────────────────────────────── */}
        <Card className="border border-[#ECEBF2]/30 shadow-xl">
          <CardBody className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <div className="animate-spin rounded-full h-10 w-10 border-b-4 border-[#6355E4]" />
              </div>
            ) : sessionExpired ? (
              <div className="text-center py-16 text-gb-textSecondary">
                <p className="font-medium text-[#1E1E1E]">{t.admin.bookingsPage.sessionExpiredTitle}</p>
                <p className="text-sm mt-1">{t.admin.bookingsPage.sessionExpiredDesc}</p>
                <Button size="sm" className="mt-3 bg-[#6355E4] text-white" onPress={() => { window.location.href = '/admin/login'; }}>
                  {t.admin.bookingsPage.sessionExpiredLoginBtn}
                </Button>
              </div>
            ) : bookings.length === 0 ? (
              <div className="text-center py-16 text-gb-textSecondary">
                <Calendar className="mx-auto mb-4 text-[#ECEBF2]" size={40} />
                <p className="font-medium">{t.admin.bookingsPage.noBookingsFound}</p>
                {hasActiveFilters && (
                  <Button size="sm" className="mt-3 bg-[#F6F5FA] text-[#1E1E1E]" onPress={clearAllFilters}>
                    {t.admin.bookingsPage.resetFilters}
                  </Button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-[#F6F5FA] border-b border-[#ECEBF2]/30">
                      <tr>
                        {[t.admin.bookingsPage.bookingNumberHeader, t.admin.calendarPage.dateAndTime, t.admin.customer, t.admin.service, t.admin.status, t.admin.price, t.admin.actions].map(h => (
                          <th key={h} className="px-5 py-3.5 text-left text-xs font-semibold text-gb-textSecondary uppercase tracking-wide">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECEBF2]/10">
                      {bookings.map((booking, index) => (
                        <tr key={booking.id}
                          onClick={() => openBookingDetails(booking)}
                          className={`hover:bg-[#F6F5FA]/60 transition-colors ${index % 2 === 0 ? "bg-white" : "bg-[#F6F5FA]/20"}`}>
                          <td className="px-5 py-4">
                            <div className="font-mono text-xs text-gb-textSecondary">{booking.bookingNumber}</div>
                            <div className="text-xs text-gb-textSecondary mt-0.5">{new Date(booking.createdAt).toLocaleDateString(dateLocale)}</div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="font-semibold text-[#1E1E1E] text-sm">{new Date(booking.bookingDate).toLocaleDateString(dateLocale)}</div>
                            <div className="text-xs text-gb-textSecondary">{booking.startTime} – {booking.endTime}</div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-1.5 flex-wrap">{booking.customerName} <CustomerHistoryChip isNew={booking.isNewCustomer} previousVisits={booking.previousVisits} />{booking.checkedInAt ? <span title="Per Check-in als angekommen markiert" className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#047857]"><CheckCircle2 size={13} /> angekommen</span> : booking.attendanceConfirmedAt && <span title="Kommt – in der Erinnerung bestätigt" className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#047857]"><CheckCircle2 size={13} /> kommt</span>}</div>
                            {booking.bookingContactName && (
                              <div className="text-xs text-gb-textSecondary italic">
                                {fillTemplate(t.admin.bookingsPage.bookedAsTemplate, { name: booking.bookingContactName })}
                              </div>
                            )}
                            {booking.customerEmail
                              ? <div className="text-xs text-gb-textSecondary break-all">{booking.customerEmail}</div>
                              : <div className="flex items-center gap-1 text-xs text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full w-fit mt-0.5"><Mail size={10} />{t.admin.bookingsPage.noEmail}</div>
                            }
                            <div className="text-xs text-gb-textSecondary">{booking.customerPhone}</div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="text-sm text-[#1E1E1E]">{booking.serviceName}{booking.hairLength && <span className="text-xs text-gb-textSecondary"> · Haare {HAIR_LENGTH_LABELS[booking.hairLength as HairLengthKey] ?? booking.hairLength}</span>}</div>
                            {booking.customerNotes && (
                              <div className="text-xs text-gb-textSecondary mt-1 max-w-xs truncate">💬 {booking.customerNotes}</div>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <Chip color={getStatusColor(booking.status)} size="sm" variant="flat">
                              {getStatusLabel(booking.status)}
                            </Chip>
                          </td>
                          <td className="px-5 py-4">
                            <div className="font-bold text-[#6355E4] text-sm">{formatPrice(booking.price, booking.currency)}</div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                              <Button size="sm"
                                isIconOnly
                                variant="flat"
                                className="bg-[#F6F5FA] text-[#6355E4] hover:bg-[#6355E4]/10"
                                startContent={<Edit size={13} />}
                                aria-label={`${t.admin.bookingsPage.changeStatusAction}: ${booking.bookingNumber}`}
                                onPress={() => openStatusModal(booking)}>

                              </Button>
                              <Button
                                size="sm"
                                variant="flat"
                                className="bg-red-50 text-red-500 hover:bg-red-100 min-w-0 px-2"
                                startContent={<Trash2 size={13} />}
                                aria-label={`${t.admin.delete}: ${booking.bookingNumber}`}
                                onPress={() => openDeleteModal(booking)}
                              />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="md:hidden p-4">
                  {bookings.map(b => <MobileBookingCard key={b.id} booking={b} />)}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-5 py-4 border-t border-[#ECEBF2]/20">
                    <div className="text-sm text-gb-textSecondary">{fillTemplate(t.admin.bookingsPage.pageOfTemplate, { page: currentPage, total: totalPages })}</div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="flat" isDisabled={currentPage === 1}
                        onPress={() => handlePageChange(currentPage - 1)}
                        startContent={<ChevronLeft size={15} />}
                        className="bg-[#F6F5FA] text-[#1E1E1E] font-semibold">
                        {t.back}
                      </Button>
                      <Button size="sm" variant="flat" isDisabled={currentPage === totalPages}
                        onPress={() => handlePageChange(currentPage + 1)}
                        endContent={<ChevronRight size={15} />}
                        className="bg-[#F6F5FA] text-[#1E1E1E] font-semibold">
                        {t.next}
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardBody>
        </Card>
      </div>

      {/* ── Status update modal ────────────────────────────────────────────── */}
      <Modal isOpen={isStatusModalOpen} onClose={onStatusModalClose} size="md" placement="center" classNames={modalClassNames}>
        <ModalContent>
          {(onModalClose) => (
            <>
              <ModalHeader>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#6355E4] flex items-center justify-center">
                    <CheckCircle size={18} className="text-white" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#1E1E1E]">{t.admin.calendarPage.updateStatus}</h2>
                    <p className="text-xs text-gb-textSecondary">{selectedBooking?.bookingNumber}</p>
                  </div>
                </div>
              </ModalHeader>
              <ModalBody>
                {selectedBooking && (
                  <div className="space-y-4">
                    <div className="bg-[#F6F5FA] p-4 rounded-xl border border-[#ECEBF2]/30">
                      <div className="font-semibold text-[#1E1E1E] text-sm">{selectedBooking.customerName}</div>
                      <div className="text-xs text-gb-textSecondary mt-1">{selectedBooking.serviceName}</div>
                      <div className="text-xs text-gb-textSecondary">
                        {new Date(selectedBooking.bookingDate).toLocaleDateString(dateLocale)} · {selectedBooking.startTime}
                      </div>
                    </div>

                    <Select
                      label={t.admin.bookingsPage.newStatus}
                      selectedKeys={[newStatus]}
                      onChange={(e) => setNewStatus(e.target.value)}
                      isRequired
                      disabledKeys={["Pending", "Confirmed", "Completed", "NoShow", "Cancelled"]
                        .filter((s) => !isStatusTransitionAllowed(selectedBooking.status, s))}
                      classNames={{
                        trigger: "bg-white border border-[#ECEBF2]/40 hover:border-[#6355E4]",
                        label: "text-gb-textSecondary",
                      }}
                    >
                      <SelectItem key="Pending" value="Pending">{t.admin.bookingStatus.pending}</SelectItem>
                      <SelectItem key="Confirmed" value="Confirmed">{t.admin.bookingStatus.confirmed}</SelectItem>
                      <SelectItem key="Completed" value="Completed">{t.admin.bookingStatus.completed}</SelectItem>
                      <SelectItem key="NoShow" value="NoShow">{t.admin.bookingStatus.noShow}</SelectItem>
                      <SelectItem key="Cancelled" value="Cancelled">{t.admin.bookingStatus.cancelled}</SelectItem>
                    </Select>
                    {(selectedBooking.status === "Completed" || selectedBooking.status === "NoShow") && (
                      <p className="text-xs text-gb-textSecondary">{t.admin.bookingsPage.statusTerminalHint}</p>
                    )}

                    <Textarea
                      label={t.admin.bookingsPage.adminNotesOptional}
                      placeholder={t.admin.bookingsPage.adminNotesPlaceholder}
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      minRows={3}
                      classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/40 hover:border-[#6355E4]" }}
                    />
                  </div>
                )}
              </ModalBody>
              <ModalFooter>
                <Button variant="flat" className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold" startContent={<X size={14} />} onPress={onModalClose}>
                  {t.cancel}
                </Button>
                <Button
                  className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                  onPress={handleStatusUpdate}
                  isLoading={updating}
                  startContent={!submitting && <Save size={14} />}
                  isDisabled={!newStatus}
                >
                  {t.save}
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      {/* ── Delete confirmation modal ──────────────────────────────────────── */}
      <Modal isOpen={isDeleteModalOpen} onClose={onDeleteModalClose} size="md" placement="center" classNames={modalClassNames}>
        <ModalContent>
          {(onModalClose) => (
            <>
              <ModalHeader>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-red-500 flex items-center justify-center">
                    <AlertTriangle size={18} className="text-white" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#1E1E1E]">{t.admin.bookingsPage.deleteBooking}</h2>
                    <p className="text-xs text-gb-textSecondary">{selectedBooking?.bookingNumber}</p>
                  </div>
                </div>
              </ModalHeader>
              <ModalBody>
                {selectedBooking && (
                  <div className="space-y-4">
                    <div className="bg-red-50 p-4 rounded-xl border border-red-200">
                      <p className="text-sm text-red-700">
                        {t.admin.bookingsPage.deleteWarning}
                      </p>
                    </div>

                    <div className="bg-[#F6F5FA] p-4 rounded-xl border border-[#ECEBF2]/30">
                      <div className="font-semibold text-[#1E1E1E] text-sm">{selectedBooking.customerName}</div>
                      <div className="text-xs text-gb-textSecondary mt-1">{selectedBooking.serviceName}</div>
                      <div className="text-xs text-gb-textSecondary">
                        {new Date(selectedBooking.bookingDate).toLocaleDateString(dateLocale)} · {selectedBooking.startTime} – {selectedBooking.endTime}
                      </div>
                    </div>

                  </div>
                )}
              </ModalBody>
              <ModalFooter>
                <Button variant="flat" className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold" startContent={<X size={14} />} onPress={onModalClose}>
                  {t.cancel}
                </Button>
                <Button
                  className="bg-gradient-to-r from-red-500 to-red-600 text-white font-semibold shadow-lg shadow-red-500/20"
                  onPress={handleDeleteBooking}
                  isLoading={deleting}
                  startContent={<Trash2 size={14} />}
                >
                  {t.admin.bookingsPage.deletePermanently}
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      {/* ── Manual Booking Modal ───────────────────────────────────────────── */}
      <Modal
        isOpen={isManualBookingModalOpen}
        onClose={() => { onManualBookingModalClose(); resetManualBookingForm(); }}
        size="2xl"
        scrollBehavior="inside"
        classNames={manualBookingModalClassNames}
      >
        <ModalContent>
          {(onModalClose) => (
            <>
              <ModalHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#6355E4] flex items-center justify-center">
                    <Plus size={18} className="text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#1E1E1E]">{t.admin.calendarPage.manualBooking}</h2>
                    <p className="text-xs text-gb-textSecondary">{t.admin.bookingsPage.manualBookingDesc}</p>
                  </div>
                </div>
              </ModalHeader>
              <ModalBody>
                {success && createdBooking ? (
                  <div className="flex-1">
                    <div className="bg-[#F6F5FA] rounded-xl border-2 border-[#ECEBF2]/30 shadow-lg overflow-hidden">
                      <div className="p-5 border-b-2 border-[#ECEBF2]/20">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[#6355E4] flex items-center justify-center">
                            <CheckCircle size={20} className="text-white" />
                          </div>
                          <div>
                            <h3 className="text-lg font-bold text-[#1E1E1E]">{t.admin.calendarPage.bookingSuccess}</h3>
                            <p className="text-xs text-gb-textSecondary font-mono">{t.admin.calendarPage.numberLabel}: {createdBooking.bookingNumber}</p>
                          </div>
                        </div>
                      </div>

                      <div className="p-5 border-b-2 border-[#ECEBF2]/20">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-7 h-7 rounded-lg bg-[#6355E4]/10 flex items-center justify-center">
                            <Scissors size={16} className="text-[#6355E4]" />
                          </div>
                          <span className="font-semibold text-[#1E1E1E] text-sm uppercase tracking-wide">{t.admin.service}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-[#1E1E1E] text-base">{createdBooking.booking.serviceName}</p>
                          <p className="text-xl font-bold text-[#6355E4]">{formatPrice(createdBooking.booking.price, createdBooking.booking.currency)}</p>
                        </div>
                        {createdBooking.booking.redeemedVoucherCode && (
                          <div className="mt-3 pt-3 border-t border-[#ECEBF2]/40 space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gb-textSecondary">{fillTemplate(t.admin.bookingsPage.voucherAppliedTemplate, { code: createdBooking.booking.redeemedVoucherCode })}</span>
                              <span className="font-semibold text-[#059669]">
                                -{formatPrice(createdBooking.booking.voucherDiscountAmount ?? 0, createdBooking.booking.currency)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-semibold text-[#1E1E1E]">{t.admin.bookingsPage.amountDueOnSite}</span>
                              <span className="font-bold text-[#1E1E1E]">
                                {formatPrice(Math.max(0, createdBooking.booking.price - (createdBooking.booking.voucherDiscountAmount ?? 0)), createdBooking.booking.currency)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="p-5 border-b-2 border-[#ECEBF2]/20">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-7 h-7 rounded-lg bg-[#6355E4]/10 flex items-center justify-center">
                            <Calendar size={16} className="text-[#6355E4]" />
                          </div>
                          <span className="font-semibold text-[#1E1E1E] text-sm uppercase tracking-wide">{t.admin.calendarPage.dateAndTime}</span>
                        </div>
                        <div className="space-y-2">
                          <p className="text-[#1E1E1E] font-medium">
                            {new Date(createdBooking.booking.bookingDate).toLocaleDateString(dateLocale, {
                              weekday: 'long',
                              day: '2-digit',
                              month: 'long',
                              year: 'numeric'
                            })}
                          </p>
                          <div className="flex items-center gap-2">
                            <Clock size={16} className="text-gb-textSecondary" />
                            <p className="text-[#1E1E1E]">
                              {createdBooking.booking.startTime} – {createdBooking.booking.endTime} {t.admin.calendarPage.clockSuffix}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="p-5 border-b-2 border-[#ECEBF2]/20">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-7 h-7 rounded-lg bg-[#6355E4]/10 flex items-center justify-center">
                            <User size={16} className="text-[#6355E4]" />
                          </div>
                          <span className="font-semibold text-[#1E1E1E] text-sm uppercase tracking-wide">{t.admin.customer}</span>
                        </div>
                        <p className="text-[#1E1E1E] font-medium text-base">
                          {createdBooking.customer.firstName} {createdBooking.customer.lastName}
                        </p>
                      </div>

                      {createdBooking.employee && (
                        <div className="p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-7 h-7 rounded-lg bg-[#6355E4]/10 flex items-center justify-center">
                              <User size={16} className="text-[#6355E4]" />
                            </div>
                            <span className="font-semibold text-[#1E1E1E] text-sm uppercase tracking-wide">{t.admin.calendarPage.specialist}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#6355E4] flex items-center justify-center text-white font-bold text-sm">
                              {createdBooking.employee.name.charAt(0)}
                            </div>
                            <p className="text-[#1E1E1E] font-medium">{createdBooking.employee.name}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">{error}</div>}

                    {packageBooking && (
                      <div className="p-3 rounded-xl border border-[#6355E4]/30 bg-[#6355E4]/5 text-sm text-[#1E1E1E] flex items-start justify-between gap-3" data-testid="package-booking-banner">
                        <div>
                          <p className="font-semibold">{t.packages.manualPackageLabel}</p>
                          <p className="text-xs text-gb-textSecondary">
                            {fillTemplate(t.packages.manualPackageFixedTemplate, { name: packageBooking.name, customer: packageBooking.customerName })}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPackageBooking(null)}
                          className="text-xs font-medium text-[#6355E4] hover:underline whitespace-nowrap"
                        >
                          {t.packages.manualPackageNone}
                        </button>
                      </div>
                    )}

                    {/* Step 1: Employee */}
                    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                      <p className="font-semibold text-[#1E1E1E] mb-3 text-sm">{t.admin.calendarPage.step1ChooseEmployee}</p>
                      {loadingEmployees ? (
                        <div className="flex items-center gap-2 p-3 bg-white rounded-lg">
                          <Spinner size="sm" />
                          <span className="text-sm text-gb-textSecondary">{t.admin.calendarPage.loadingEmployees}</span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          {employees.map(emp => (
                            <button
                              key={emp.id}
                              onClick={() => handleEmployeeSelect(emp.id)}
                              className={`text-left p-3 rounded-xl border-2 transition-all ${selectedEmployeeId === emp.id
                                ? 'border-[#6355E4] bg-[#6355E4]/5'
                                : 'border-[#ECEBF2]/30 bg-white hover:border-[#6355E4]/30'
                                }`}
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${selectedEmployeeId === emp.id
                                  ? 'bg-[#6355E4] text-white'
                                  : 'bg-[#ECEBF2]/20 text-[#6355E4]'
                                  }`}>
                                  {emp.name.charAt(0)}
                                </div>
                                <div>
                                  <p className="font-semibold text-[#1E1E1E] text-sm">{emp.name}</p>
                                  <p className="text-[10px] text-gb-textSecondary">{emp.role}</p>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Step 2: Service with integrated search */}
                    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                      <p className="font-semibold text-[#1E1E1E] mb-3 text-sm">{t.admin.calendarPage.step2ChooseService}</p>

                      {!selectedEmployeeId ? (
                        <div className="p-3 bg-white rounded-lg text-center text-sm text-gb-textSecondary">
                          {t.admin.calendarPage.chooseEmployeeFirst}
                        </div>
                      ) : loadingEmployeeServices ? (
                        <div className="flex items-center gap-2 p-3 bg-white rounded-lg">
                          <Spinner size="sm" />
                          <span className="text-sm text-gb-textSecondary">{t.admin.calendarPage.loadingServices}</span>
                        </div>
                      ) : packageBooking ? (
                        <div className="p-3 bg-white rounded-lg border border-[#ECEBF2]/30">
                          <p className="text-sm font-semibold text-[#1E1E1E]">{packageBooking.serviceName}</p>
                          {!employeeServices.some(s => s.id === packageBooking.serviceId) && (
                            <p className="text-xs text-amber-700 mt-1">{t.packages.employeeNoService}</p>
                          )}
                        </div>
                      ) : (
                        <Popover placement="bottom" isOpen={isServicePopoverOpen} onOpenChange={setIsServicePopoverOpen}>
                          <PopoverTrigger>
                            <Button
                              variant="flat"
                              className="w-full justify-start bg-white border border-[#ECEBF2]/30 text-[#1E1E1E] h-12"
                              endContent={<Search size={18} className="text-gb-textSecondary" />}
                              isDisabled={!selectedEmployeeId}
                            >
                              {bookingForm.serviceId ?
                                (employeeServices.find(s => s.id === bookingForm.serviceId)?.name ||
                                  services.find(s => s.id === bookingForm.serviceId)?.name ||
                                  t.admin.calendarPage.chooseServicePlaceholder)
                                : t.admin.calendarPage.searchOrChooseService}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-[400px] p-0">
                            <div className="w-full">
                              <Input
                                placeholder={t.admin.calendarPage.searchServicePlaceholder}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="border-b border-[#ECEBF2]/20"
                                startContent={<Search size={18} className="text-gb-textSecondary" />}
                                classNames={{
                                  inputWrapper: "bg-transparent shadow-none",
                                  base: "p-3"
                                }}
                                autoFocus
                              />
                              <div className="max-h-[300px] overflow-y-auto">
                                {employeeServices.length > 0 ? (
                                  employeeServices
                                    .filter(service =>
                                      service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                      (service.description && service.description.toLowerCase().includes(searchTerm.toLowerCase()))
                                    )
                                    .map(service => (
                                      <button
                                        key={service.id}
                                        className={`w-full text-left p-3 hover:bg-[#F6F5FA] transition-colors border-b border-[#ECEBF2]/10 last:border-0 ${bookingForm.serviceId === service.id ? 'bg-[#6355E4]/5' : ''
                                          }`}
                                        onClick={() => {
                                          setBookingForm(prev => ({ ...prev, serviceId: service.id }));
                                          setSearchTerm('');
                                          setIsServicePopoverOpen(false);
                                        }}
                                      >
                                        <div className="font-medium text-[#1E1E1E]">{service.name}</div>
                                        <div className="flex items-center gap-2 mt-1">
                                          <span className="text-xs text-[#6355E4] font-semibold">
                                            {formatPrice(service.price, service.currency)}
                                          </span>
                                          <span className="text-xs text-gb-textSecondary">
                                            {service.durationMinutes} {t.admin.durationUnits.minShort}
                                          </span>
                                        </div>
                                        {service.description && (
                                          <div className="text-xs text-gb-textSecondary mt-1 line-clamp-2">
                                            {service.description}
                                          </div>
                                        )}
                                      </button>
                                    ))
                                ) : (
                                  <div className="p-4 text-center text-gb-textSecondary">
                                    {t.admin.calendarPage.noServicesForEmployee}
                                  </div>
                                )}
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                      )}
                    </div>

                    {!packageBooking && (
                      <AdminAddOnPicker
                        serviceId={bookingForm.serviceId}
                        employeeId={selectedEmployeeId}
                        value={manualExtras}
                        onChange={(ids) => { setManualExtras(ids); setBookingForm((f) => ({ ...f, startTime: '' })); }}
                        disabled={submitting}
                      />
                    )}

                    {/* Step 3: Date */}
                    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                      <p className="font-semibold text-[#1E1E1E] mb-3 text-sm">{t.admin.calendarPage.step3ChooseDate}</p>
                      <Input
                        type="date"
                        value={bookingForm.bookingDate}
                        min={moment().format('YYYY-MM-DD')}
                        max={moment().add(60, 'days').format('YYYY-MM-DD')}
                        onChange={(e) => setBookingForm({ ...bookingForm, bookingDate: e.target.value })}
                        isDisabled={submitting}
                        classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/30" }}
                      />
                    </div>

                    {/* Step 4: Time */}
                    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                      <p className="font-semibold text-[#1E1E1E] mb-3 text-sm">{t.admin.calendarPage.step4ChooseTime}</p>
                      {loadingSlots ? (
                        <div className="flex items-center gap-2 p-3 bg-white rounded-lg">
                          <Spinner size="sm" />
                          <span className="text-sm text-gb-textSecondary">{t.admin.calendarPage.loadingSlots}</span>
                        </div>
                      ) : availableSlots.length > 0 ? (
                        <div className="grid grid-cols-4 gap-2">
                          {availableSlots.map(slot => (
                            <Button
                              key={slot.startTime}
                              size="sm"
                              className={`${bookingForm.startTime === slot.startTime
                                ? 'bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold'
                                : 'bg-white border border-[#ECEBF2] text-[#1E1E1E] hover:border-[#6355E4]/40'
                                }`}
                              onPress={() => setBookingForm({ ...bookingForm, startTime: slot.startTime })}
                              isDisabled={submitting}
                            >
                              {slot.startTime}
                            </Button>
                          ))}
                        </div>
                      ) : (
                        <div className="p-3 bg-white rounded-lg text-center text-sm text-gb-textSecondary">
                          {bookingForm.serviceId
                            ? (slotsMessage || t.admin.calendarPage.noSlotsAvailable)
                            : t.admin.calendarPage.chooseServiceAndDateFirst}
                        </div>
                      )}
                    </div>

                    {/* Step 5: Customer */}
                    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                      <p className="font-semibold text-[#1E1E1E] mb-3 text-sm">{t.admin.calendarPage.step5CustomerData}</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <Input
                          label={t.admin.calendarPage.firstName}
                          placeholder={t.admin.calendarPage.firstNamePlaceholder}
                          value={bookingForm.firstName}
                          onChange={(e) => setBookingForm({ ...bookingForm, firstName: e.target.value })}
                          isReadOnly={!!packageBooking}
                          isRequired
                          isDisabled={submitting}
                          classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/30" }}
                        />
                        <Input
                          label={t.admin.calendarPage.lastName}
                          placeholder={t.admin.calendarPage.lastNamePlaceholder}
                          value={bookingForm.lastName}
                          onChange={(e) => setBookingForm({ ...bookingForm, lastName: e.target.value })}
                          isReadOnly={!!packageBooking}
                          isRequired
                          isDisabled={submitting}
                          classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/30" }}
                        />
                        <Input
                          label={t.admin.calendarPage.emailOptional}
                          type="email"
                          value={bookingForm.email}
                          onChange={(e) => setBookingForm({ ...bookingForm, email: e.target.value })}
                          isReadOnly={!!packageBooking}
                          isDisabled={submitting}
                          classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/30" }}
                        />
                        <Input
                          label={t.admin.calendarPage.phoneOptional}
                          type="tel"
                          value={bookingForm.phone}
                          onChange={(e) => setBookingForm({ ...bookingForm, phone: e.target.value })}
                          isReadOnly={!!packageBooking}
                          isDisabled={submitting}
                          classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/30" }}
                        />
                      </div>
                      <div className="mt-3">
                        <Textarea
                          label={t.admin.calendarPage.notesOptionalField}
                          value={bookingForm.customerNotes}
                          onChange={(e) => setBookingForm({ ...bookingForm, customerNotes: e.target.value })}
                          isDisabled={submitting}
                          classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/30" }}
                        />
                      </div>
                      <div className="mt-3">
                        <Input
                          label={t.admin.bookingsPage.voucherCodeOptional}
                          value={bookingForm.voucherCode}
                          onChange={(e) => setBookingForm({ ...bookingForm, voucherCode: e.target.value.toUpperCase() })}
                          isDisabled={submitting}
                          classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/30" }}
                        />
                      </div>
                    </div>

                    {/* Summary */}
                    {selectedService && (
                      <div className="bg-[#6355E4]/5 border border-[#6355E4]/20 p-3 rounded-xl flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-[#1E1E1E] text-sm">{selectedService.name}</p>
                          <p className="text-xs text-gb-textSecondary">
                            {selectedService.durationMinutes} {t.admin.durationUnits.minShort}
                            {employees.find(e => e.id === selectedEmployeeId)?.name
                              ? ` · ${employees.find(e => e.id === selectedEmployeeId)!.name}`
                              : ''}
                          </p>
                        </div>
                        <p className="text-lg font-bold text-[#6355E4]">{formatPrice(selectedService.price, selectedService.currency)} </p>
                      </div>
                    )}
                  </div>
                )}
              </ModalBody>
              <ModalFooter>
                <Button
                  variant="flat"
                  className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold"
                  onPress={onModalClose}
                  startContent={<X size={14} />}
                  isDisabled={submitting}>
                  {success ? t.close : t.cancel}
                </Button>
                {!success && !createdBooking && (
                  <Button
                    className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                    onPress={handleCreateManualBooking}
                    isLoading={submitting}
                    isDisabled={!bookingForm.serviceId || !bookingForm.bookingDate || !bookingForm.startTime || !bookingForm.firstName || !bookingForm.lastName}
                    endContent={<ChevronRightIcon size={18} />}>
                    {t.admin.calendarPage.createBooking}
                  </Button>
                )}
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      {confirmDialog}
    </div>
  );
}
