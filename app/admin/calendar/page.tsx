"use client";

import { useEffect, useState, useCallback } from "react";
import { InspirationPanel } from "@/components/admin/bookings/InspirationPanel";
import { NoShowProtectionInfo } from "@/components/admin/bookings/NoShowProtectionInfo";
import { useConfirm } from "@/components/ConfirmDialog";
import { hairLengthApi, type HairLengthOption } from "@/lib/api/hairLength";
import { ColorRecordPanel } from "@/components/admin/color/ColorRecordPanel";
import { BookingPackagePanel } from "@/components/admin/bookings/BookingPackagePanel";
import { Calendar, momentLocalizer, Views } from "react-big-calendar";
import withDragAndDrop, { type EventInteractionArgs } from "react-big-calendar/lib/addons/dragAndDrop";
import "react-big-calendar/lib/addons/dragAndDrop/styles.css";
import { AdminAddOnPicker } from "@/components/admin/AdminAddOnPicker";
import moment from "moment";
import "moment/locale/de";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { Card, CardBody } from "@nextui-org/card";
import { Button } from "@nextui-org/button";
import { Modal, ModalContent, ModalHeader, ModalBody, ModalFooter } from "@nextui-org/modal";
import { Spinner } from "@nextui-org/spinner";
import { Select, SelectItem } from "@nextui-org/select";
import { Input, Textarea } from "@nextui-org/input";
import {
  Calendar as CalendarIconLucide, Clock, User, Phone, Mail, Plus, AlertCircle,
  CheckCircle, Ban, Scissors, MessageCircle, Hash, CreditCard,
  CalendarDays, ChevronRight, Search
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@nextui-org/react";
import { Switch } from "@nextui-org/switch";
import { CalendarRange, X, CalendarArrowDown } from "lucide-react";
import { CalendarFeedPanel } from "@/components/admin/CalendarFeedPanel";

import { adminApi, BookingListItem, Service, CreateManualBookingDto, ManualBookingResponse, moveBooking } from "@/lib/api/admin";
import { bookingApi, TimeSlot, Employee, getAvailability } from "@/lib/api/booking";
import { blockedTimeSlotsApi, BlockedTimeSlot, CreateBlockedTimeSlotDto, CreateBlockedDateRangeDto } from "@/lib/api/blockedTimeSlots";
import { isStatusTransitionAllowed } from "@/lib/utils/bookingStatusTransitions";
import { toast } from "sonner";
import { useAuth } from "@/lib/contexts/AuthContext";
import { useTranslation } from "@/lib/i18n/LanguageContext";
import type { Translations } from "@/lib/i18n/translations";
import { formatPrice } from "@/lib/utils/currency";

const localizer = momentLocalizer(moment);

interface BookingEvent {
  id: string; title: string; start: Date; end: Date;
  resource: BookingListItem; type: 'booking'; status: string;
}
interface BlockedEvent {
  id: string; title: string; start: Date; end: Date;
  resource: BlockedTimeSlot; type: 'blocked';
}
type CalendarEvent = BookingEvent | BlockedEvent;

// Drag & drop: bookings can be moved to another time/day; the duration stays (no resizing).
const DnDCalendar = withDragAndDrop<CalendarEvent>(Calendar);
const isMovable = (e: CalendarEvent) =>
  e.type === 'booking' && (e.status === 'Pending' || e.status === 'Confirmed') && e.start > new Date();

interface PendingMove {
  event: BookingEvent;
  start: Date;
  employeeId: string;
  notify: boolean;
}

const statusColors = {
  Confirmed: "#10b981", Pending: "#f59e0b", Completed: "#3b82f6",
  Cancelled: "#ef4444", NoShow: "#6b7280"
};
function getStatusLabels(t: Translations) {
  return {
    Confirmed: t.admin.bookingStatus.confirmed, Pending: t.admin.bookingStatus.pending, Completed: t.admin.bookingStatus.completed,
    Cancelled: t.admin.bookingStatus.cancelled, NoShow: t.admin.bookingStatus.noShow,
  };
}
const modalClassNames = {
  base: "bg-white border border-[#ECEBF2]/30 shadow-2xl",
  header: "border-b border-[#ECEBF2]/20 bg-gradient-to-r from-[#F6F5FA] to-white",
  footer: "border-t border-[#ECEBF2]/20 bg-[#F6F5FA]/30",
  body: "py-4"
};

export default function AdminCalendarPage() {
  const { confirm: confirmDialog, dialog: confirmDialogNode } = useConfirm();
  const { hasRole, isEmployee, user, loading: authLoading } = useAuth();
  const { t, lang } = useTranslation();
  const isAdmin = hasRole(['Admin', 'Owner', 'TenantAdmin']);
  const statusLabels = getStatusLabels(t);

  useEffect(() => { moment.locale(lang); }, [lang]);

  // Friseur: services priced by hair length need the length for duration (slots) and price.
  const [hairOptions, setHairOptions] = useState<Record<string, HairLengthOption[]>>({});
  const [manualHairLength, setManualHairLength] = useState("");
  // Kombi-Termin: further services in the same appointment (AdminAddOnPicker).
  const [manualExtras, setManualExtras] = useState<string[]>([]);
  useEffect(() => {
    hairLengthApi.getOptions().then((d) => setHairOptions(d.enabled ? d.services : {})).catch(() => {});
  }, []);

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [isManualBookingModalOpen, setIsManualBookingModalOpen] = useState(false);
  const [isBlockedSlotModalOpen, setIsBlockedSlotModalOpen] = useState(false);
  const [isFeedModalOpen, setIsFeedModalOpen] = useState(false);
  const [date, setDate] = useState(new Date());
  const [view, setView] = useState(Views.MONTH);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [updating, setUpdating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittingBlocked, setSubmittingBlocked] = useState(false);
  const [success, setSuccess] = useState(false);
  const [createdBooking, setCreatedBooking] = useState<ManualBookingResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<{ start: Date; end: Date } | null>(null);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [slotsMessage, setSlotsMessage] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");
  const [isRange, setIsRange] = useState(false);
  const [singleForm, setSingleForm] = useState<CreateBlockedTimeSlotDto>({
    blockDate: "",
    startTime: "",
    endTime: "",
    reason: ""
  });
  const [rangeForm, setRangeForm] = useState<CreateBlockedDateRangeDto>({
    fromDate: "",
    toDate: "",
    startTime: "",
    endTime: "",
    reason: ""
  });

  // Add these states with the other useState declarations
const [employeeServices, setEmployeeServices] = useState<Service[]>([]);
const [loadingEmployeeServices, setLoadingEmployeeServices] = useState(false);

  const [bookingForm, setBookingForm] = useState<{
    serviceId: string;
    bookingDate: string;
    startTime: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    customerNotes: string;
  }>({
    serviceId: '',
    bookingDate: moment().format('YYYY-MM-DD'),
    startTime: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    customerNotes: ''
  });

  const [isServicePopoverOpen, setIsServicePopoverOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Add this function to load services by employee
const loadServicesForEmployee = useCallback(async (employeeId: string) => {
  if (!employeeId) return;
  
  setLoadingEmployeeServices(true);
  try {
    // You'll need to add this function to your adminApi
    const data = await adminApi.getServicesByEmployee(employeeId);
    setEmployeeServices(data);
  } catch (error) {
    void error;
    setEmployeeServices([]);
  } finally {
    setLoadingEmployeeServices(false);
  }
}, []);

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

    bookingApi.getEmployees()
      .then((data: Employee[]) => {
        setEmployees(data);
        if (data.length > 0) {
          setSelectedEmployeeId(data[0].id);
          void loadServicesForEmployee(data[0].id);
        }
      })
      .catch(() => setEmployees([]))
      .finally(() => setLoadingEmployees(false));
  }, [authLoading, isEmployee, user?.id, user?.name, user?.firstName, user?.lastName, user?.username, user?.role, user?.specialty, user?.location, loadServicesForEmployee, t]);
  const loadEvents = useCallback(async () => {
    try {
      setLoading(true);
      const startOfMonth = moment(date).startOf('month').format('YYYY-MM-DD');
      const endOfMonth = moment(date).endOf('month').format('YYYY-MM-DD');

      // Employees only see their own bookings; admins see all
      const bookingsResponse = await adminApi.getBookings({
        fromDate: startOfMonth,
        toDate: endOfMonth,
        pageSize: 100,
        ...(isEmployee && user?.id ? { employeeId: user.id } : {}),
      });

      // Load blocked slots — employees only see own, admins see all
      const startDate = new Date(date);
      startDate.setMonth(startDate.getMonth() - 1);
      const endDate = new Date(date);
      endDate.setMonth(endDate.getMonth() + 1);

      const blockedSlots = await blockedTimeSlotsApi.getAll(startDate, endDate, !isEmployee && isAdmin);

      const bookingEvents: BookingEvent[] = bookingsResponse.items.map((booking: BookingListItem) => ({
        id: booking.id,
        title: `${booking.customerName} - ${booking.serviceName}`,
        start: new Date(`${booking.bookingDate}T${booking.startTime}`),
        end: new Date(`${booking.bookingDate}T${booking.endTime}`),
        resource: booking,
        type: 'booking',
        status: booking.status
      }));

      const blockedEvents: BlockedEvent[] = blockedSlots.map((slot: BlockedTimeSlot) => ({
        id: `blocked-${slot.id}`,
        title: `🚫 ${t.admin.calendarPage.blocked}${slot.reason ? `: ${slot.reason}` : ''}`,
        start: new Date(`${slot.blockDate}T${slot.startTime}`),
        end: new Date(`${slot.blockDate}T${slot.endTime}`),
        resource: slot,
        type: 'blocked'
      }));

      setEvents([...bookingEvents, ...blockedEvents]);
    } catch (error) {
      void error;
    } finally {
      setLoading(false);
    }
  }, [date, isAdmin, isEmployee, user?.id, t]);

  useEffect(() => { void loadEvents(); }, [loadEvents]);

  const loadServices = useCallback(async () => {
    try {
      const data = await adminApi.getServices();
      setServices(data);
    } catch (error) {
      void error;
    }
  }, []);

  const loadAvailableSlots = useCallback(async () => {
    if (!bookingForm.serviceId || !bookingForm.bookingDate || !selectedEmployeeId) {
      setAvailableSlots([]);
      setSlotsMessage(null);
      return;
    }

    try {
      setLoadingSlots(true);
      // Pass employeeId to getAvailability
      const data = await getAvailability(bookingForm.serviceId, bookingForm.bookingDate, selectedEmployeeId, undefined, undefined, manualHairLength || undefined, manualExtras);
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
  }, [bookingForm.bookingDate, bookingForm.serviceId, bookingForm.startTime, selectedEmployeeId, manualHairLength, manualExtras]);

  useEffect(() => { void loadServices(); }, [loadServices]);

  useEffect(() => {
    if (bookingForm.serviceId && bookingForm.bookingDate && selectedEmployeeId) {
      void loadAvailableSlots();
    } else {
      setAvailableSlots([]);
    }
  }, [bookingForm.serviceId, bookingForm.bookingDate, selectedEmployeeId, loadAvailableSlots]);

  const handleStatusUpdate = async (newStatus: string) => {
    if (!selectedEvent || selectedEvent.type !== 'booking') return;
    try {
      setUpdating(true);
      await adminApi.updateBookingStatus(selectedEvent.resource.id, { status: newStatus });
      setEvents(prev => prev.map(event =>
        event.id === selectedEvent.id && event.type === 'booking'
          ? { ...event, status: newStatus, resource: { ...event.resource, status: newStatus } as BookingListItem }
          : event
      ));
      setIsBookingModalOpen(false);
    } catch (error: any) {
      toast.error(t.admin.bookingsPage.updateErrorPrefix + (error.response?.data?.message || error.message));
    } finally {
      setUpdating(false);
    }
  };

const resetManualBookingForm = () => {
  setSuccess(false);
  setCreatedBooking(null);
  setSelectedSlot(null);
  setError(null);
  setEmployeeServices([]); // Add this line
  setManualExtras([]);
  if (employees.length > 0) setSelectedEmployeeId(employees[0].id);
  setBookingForm({
    serviceId: '',
    bookingDate: moment().format('YYYY-MM-DD'),
    startTime: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    customerNotes: ''
  });
  setAvailableSlots([]);

    if (employees.length > 0) {
    const firstEmployeeId = employees[0].id;
    setSelectedEmployeeId(firstEmployeeId);
    loadServicesForEmployee(firstEmployeeId);
  }
};

const handleCreateManualBooking = async () => {
  setError(null);
  setSubmitting(true);
  try {
    // First try to find in employeeServices, then fall back to global services
    const selectedService = employeeServices.find(s => s.id === bookingForm.serviceId) || 
                           services.find(s => s.id === bookingForm.serviceId);
    
    if (!selectedService) throw new Error(t.admin.calendarPage.serviceNotFound);
    if (hairOptions[bookingForm.serviceId]?.length && !manualHairLength) throw new Error("Bitte die Haarlänge auswählen.");

    const availabilityCheck = await bookingApi.getAvailability(
      bookingForm.serviceId,
      bookingForm.bookingDate,
      selectedEmployeeId,
      undefined,
      undefined,
      manualHairLength || undefined,
      manualExtras,
    );
    const isSlotAvailable = availabilityCheck.availableSlots?.some(
      (slot: { startTime: string; isAvailable: any; }) => slot.startTime === bookingForm.startTime && slot.isAvailable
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
      hairLength: manualHairLength || null,
      extraServiceIds: manualExtras.length ? manualExtras : undefined,
    };

    let booking;
    try {
      booking = await adminApi.createManualBooking(bookingData);
    } catch (err: any) {
      // Beauty: minimum interval between treatments — admins may book anyway (e.g. a touch-up).
      const data = err?.response?.data;
      if (err?.response?.status === 409 && data?.code && data?.canOverride) {
        const ok = await confirmDialog({
          title: data.code === "follow_up" ? "Auffüll-Regel nicht eingehalten" : "Mindestabstand nicht eingehalten",
          message: `${data.message}\n\nTrotzdem buchen, z. B. für eine Nachbehandlung?`,
          confirmLabel: "Trotzdem buchen",
          variant: "warning",
        });
        if (!ok) throw new Error(data.message);
        booking = await adminApi.createManualBooking({ ...bookingData, overrideMinInterval: true });
      } else {
        throw new Error(data?.message ?? err?.message);
      }
    }
    setCreatedBooking(booking);
    setSuccess(true);
    await loadEvents();

    setTimeout(() => {
      setIsManualBookingModalOpen(false);
      resetManualBookingForm();
    }, 3000);
  } catch (error: any) {
    void error;
    setError(error.message || t.admin.calendarPage.bookingCreateError);
  } finally {
    setSubmitting(false);
  }
};

  const handleCreateBlockedSlot = async () => {
    setError(null);
    setSubmittingBlocked(true);
    try {
      if (isRange) {
        if (!rangeForm.fromDate || !rangeForm.toDate || !rangeForm.startTime || !rangeForm.endTime) {
          throw new Error(t.admin.calendarPage.fillRequiredFields);
        }
        const result = await blockedTimeSlotsApi.createRange(rangeForm);
        if (!result.success) throw new Error(result.message);
      } else {
        if (!singleForm.blockDate || !singleForm.startTime || !singleForm.endTime) {
          throw new Error(t.admin.calendarPage.fillRequiredFields);
        }
        const result = await blockedTimeSlotsApi.create(singleForm);
        if (!result.success) throw new Error(result.message);
      }

      await loadEvents();
      setIsBlockedSlotModalOpen(false);

      // Reset forms
      setIsRange(false);
      setSingleForm({ blockDate: "", startTime: "", endTime: "", reason: "" });
      setRangeForm({ fromDate: "", toDate: "", startTime: "", endTime: "", reason: "" });

    } catch (error: any) {
      setError(error.message || t.admin.calendarPage.blockedSlotError);
    } finally {
      setSubmittingBlocked(false);
    }
  };

  const eventStyleGetter = (event: CalendarEvent) => {
    if (event.type === 'blocked') {
      return {
        style: {
          backgroundColor: '#6b7280',
          backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 5px, rgba(255,255,255,0.1) 5px, rgba(255,255,255,0.1) 10px)',
          borderRadius: "4px",
          opacity: 0.8,
          color: "white",
          border: "2px dashed #9ca3af",
        }
      };
    }
    const backgroundColor = statusColors[(event.status as keyof typeof statusColors)] || "#3b82f6";
    return {
      style: {
        backgroundColor,
        borderRadius: "4px",
        opacity: 0.9,
        color: "white",
        border: "none",
        fontWeight: 500,
        fontSize: '0.85rem'
      }
    };
  };

  const filteredEvents = filterStatus === "all" ? events
    : filterStatus === "blocked" ? events.filter(e => e.type === 'blocked')
      : events.filter(e => e.type === 'booking' && e.status === filterStatus);

  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [moving, setMoving] = useState(false);

  const handleEventDrop = ({ event, start, isAllDay }: EventInteractionArgs<CalendarEvent>) => {
    if (!isMovable(event) || event.type !== 'booking') return;
    let target = new Date(start);
    // Month view (or the all-day row) only picks the day — keep the appointment's time.
    if (view === Views.MONTH || isAllDay) {
      target = moment(target).set({ hour: event.start.getHours(), minute: event.start.getMinutes(), second: 0 }).toDate();
    }
    if (target.getTime() === event.start.getTime()) return;
    setPendingMove({
      event,
      start: target,
      employeeId: event.resource.employeeId ?? '',
      notify: !!event.resource.customerEmail,
    });
  };

  const submitMove = async (force = false) => {
    if (!pendingMove) return;
    const { event, start, employeeId, notify } = pendingMove;
    setMoving(true);
    try {
      await moveBooking(event.resource.id, {
        date: moment(start).format('YYYY-MM-DD'),
        startTime: moment(start).format('HH:mm'),
        employeeId: employeeId || null,
        notifyCustomer: notify,
        force,
      });
      toast.success(notify ? 'Termin verschoben – die Kundin bekommt eine E-Mail.' : 'Termin verschoben.');
      setPendingMove(null);
      await loadEvents();
    } catch (err: any) {
      const data = err?.response?.data;
      if (!force && err?.response?.status === 409 && data?.code === 'slot_unavailable' && data?.canOverride) {
        setMoving(false);
        const ok = await confirmDialog({
          title: 'Zeit ist nicht frei',
          message: `${data.message}\n\nTrotzdem dorthin verschieben?`,
          confirmLabel: 'Trotzdem verschieben',
          variant: 'warning',
        });
        if (ok) await submitMove(true);
        return;
      }
      toast.error(data?.message ?? 'Der Termin konnte nicht verschoben werden.');
    } finally {
      setMoving(false);
    }
  };

  const handleSelectEvent = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setIsBookingModalOpen(true);
  };

  const handleSelectSlot = (slotInfo: { start: Date; end: Date }) => {
    setSelectedSlot(slotInfo);
    setBookingForm({
      ...bookingForm,
      bookingDate: moment(slotInfo.start).format('YYYY-MM-DD'),
      startTime: '',
      serviceId: ''
    });
    setAvailableSlots([]);
    setIsManualBookingModalOpen(true);
  };

  const handleOpenManualBooking = () => {
    resetManualBookingForm();
    setIsManualBookingModalOpen(true);
  };

  const selectedService = services.find(s => s.id === bookingForm.serviceId);

  const filteredServices = services.filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading && events.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F6F5FA] to-white flex items-center justify-center">
        <div className="text-center">
          <Spinner size="lg" />
          <p className="mt-4 text-gb-textSecondary">{t.admin.calendarPage.calendarLoading}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F6F5FA] to-white p-4 sm:p-5 lg:h-dvh lg:min-h-0 lg:overflow-hidden lg:p-5">
      <div className="mx-auto max-w-[1600px] lg:flex lg:h-full lg:min-h-0 lg:flex-col">
        {/* Header */}
        <div className="mb-3 flex shrink-0 flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold leading-tight text-[#1E1E1E] sm:text-[28px]">{t.admin.calendar}</h1>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-gb-textSecondary sm:text-sm">
              {t.admin.calendarPage.subtitle}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button
              size="sm"
              variant="bordered"
              className="h-9 border-[#ECEBF2] bg-white px-4 font-semibold text-[#1E1E1E]"
              startContent={<CalendarArrowDown size={16} />}
              onPress={() => setIsFeedModalOpen(true)}
            >
              Kalender-Abo
            </Button>
            <Button
              size="sm"
              className="h-9 bg-gradient-to-r from-[#6b7280] to-[#4b5563] px-4 font-semibold text-white shadow-md"
              startContent={<Ban size={16} />}
              onPress={() => setIsBlockedSlotModalOpen(true)}
            >
              {t.admin.calendarPage.blockSlot}
            </Button>
            <Button
              size="sm"
              className="h-9 bg-gradient-to-r from-[#6355E4] to-[#17A398] px-4 font-semibold text-white shadow-md shadow-[#6355E4]/20"
              startContent={<Plus size={16} />}
              onPress={handleOpenManualBooking}
            >
              {t.admin.calendarPage.createBooking}
            </Button>
          </div>
        </div>

        {/* Filter and legend */}
        <Card className="mb-3 shrink-0 border border-[#ECEBF2]/60 shadow-md">
          <CardBody className="p-2.5 sm:px-3">
            <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
              <Select
                size="sm"
                label={t.admin.calendarPage.filterByStatus}
                selectedKeys={filterStatus ? [filterStatus] : []}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full shrink-0 sm:w-64"
                classNames={{ trigger: "h-10 min-h-10 bg-white border border-[#ECEBF2]" }}
              >
                <SelectItem key="all" value="all">{t.admin.calendarPage.allAppointments}</SelectItem>
                <SelectItem key="blocked" value="blocked">{t.admin.calendarPage.blockedTimes}</SelectItem>
                <SelectItem key="Confirmed" value="Confirmed">{t.admin.bookingStatus.confirmed}</SelectItem>
                <SelectItem key="Pending" value="Pending">{t.admin.bookingStatus.pending}</SelectItem>
                <SelectItem key="Completed" value="Completed">{t.admin.bookingStatus.completed}</SelectItem>
                <SelectItem key="Cancelled" value="Cancelled">{t.admin.bookingStatus.cancelled}</SelectItem>
                <SelectItem key="NoShow" value="NoShow">{t.admin.bookingStatus.noShow}</SelectItem>
              </Select>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-xs text-[#565A72]">
                {Object.entries(statusLabels).map(([status, label]) => (
                  <div key={status} className="flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: statusColors[status as keyof typeof statusColors] }}
                    />
                    <span>{label}</span>
                  </div>
                ))}
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#6b7280]" />
                  <span>{t.admin.calendarPage.blocked}</span>
                </div>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Calendar */}
        <Card className="overflow-hidden border border-[#ECEBF2]/60 shadow-lg lg:min-h-0 lg:flex-1">
          <CardBody className="h-full p-0">
            <div className="h-[620px] lg:h-full">
              <DnDCalendar
                className="gentle-calendar"
                localizer={localizer}
                events={filteredEvents}
                draggableAccessor={isMovable}
                resizable={false}
                onEventDrop={handleEventDrop}
                startAccessor="start"
                endAccessor="end"
                style={{ height: "100%" }}
                eventPropGetter={eventStyleGetter}
                onSelectEvent={(e) => handleSelectEvent(e as CalendarEvent)}
                onSelectSlot={handleSelectSlot}
                selectable
                views={[Views.MONTH, Views.WEEK, Views.DAY, Views.AGENDA]}
                defaultView={Views.MONTH}
                view={view}
                onView={(newView) => setView(newView as typeof view)}
                date={date}
                onNavigate={setDate}
                messages={{
                  next: t.admin.calendarPage.calNext,
                  previous: t.admin.calendarPage.calPrevious,
                  today: t.admin.calendarPage.calToday,
                  month: t.admin.calendarPage.calMonth,
                  week: t.admin.calendarPage.calWeek,
                  day: t.admin.calendarPage.calDay,
                  agenda: t.admin.calendarPage.calAgenda,
                  date: t.admin.date,
                  time: t.admin.time,
                  event: t.admin.calendarPage.calEvent,
                  noEventsInRange: t.admin.calendarPage.calNoEvents
                }}
                formats={{
                  dateFormat: 'DD',
                  dayFormat: 'ddd DD.MM',
                  dayHeaderFormat: 'dddd DD.MM.YYYY',
                  dayRangeHeaderFormat: ({ start, end }) => `${moment(start).format('DD.MM.YYYY')} - ${moment(end).format('DD.MM.YYYY')}`,
                  monthHeaderFormat: 'MMMM YYYY',
                  agendaHeaderFormat: ({ start, end }) => `${moment(start).format('DD.MM.YYYY')} - ${moment(end).format('DD.MM.YYYY')}`
                }}
                culture={lang}
              />
            </div>
          </CardBody>
        </Card>

        {/* Booking Details Modal */}
        <Modal isOpen={isBookingModalOpen} onClose={() => setIsBookingModalOpen(false)} size="2xl" scrollBehavior="inside" classNames={modalClassNames}>
          <ModalContent>
            {(onClose) => (
              <>
                <ModalHeader>
                  {selectedEvent?.type === 'booking' ? (
                    <div className="flex items-center gap-3 w-full">
                      <div className="w-10 h-10 rounded-full bg-[#6355E4] flex items-center justify-center">
                        <User size={20} className="text-white" />
                      </div>
                      <div className="flex-1">
                        <h2 className="text-lg font-bold text-[#1E1E1E]">{t.admin.calendarPage.appointmentDetails}</h2>
                        <p className="text-sm text-gb-textSecondary flex items-center gap-1">
                          <Hash size={12} />{selectedEvent?.resource.bookingNumber}
                        </p>
                      </div>
                      <span className="text-xs font-semibold px-3 py-1 rounded-full text-white"
                        style={{ backgroundColor: statusColors[selectedEvent?.status as keyof typeof statusColors] }}>
                        {statusLabels[selectedEvent?.status as keyof typeof statusLabels]}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#6b7280] flex items-center justify-center">
                        <Ban size={20} className="text-white" />
                      </div>
                      <h2 className="text-lg font-bold text-[#1E1E1E]">{t.admin.calendarPage.blockedTime}</h2>
                    </div>
                  )}
                </ModalHeader>
                <ModalBody>
                  {selectedEvent?.type === 'booking' ? (
                    <div className="space-y-4">
                      <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                        <div className="flex items-center gap-2 mb-3">
                          <Scissors size={16} className="text-[#6355E4]" />
                          <span className="font-semibold text-[#1E1E1E]">{t.admin.service}</span>
                        </div>
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-[#1E1E1E]">{selectedEvent.resource.serviceName}</p>
                            <p className="text-sm text-gb-textSecondary flex items-center gap-1 mt-1">
                              <Clock size={13} />
                              {moment(selectedEvent.start).format('DD.MM.YYYY')} · {moment(selectedEvent.start).format('HH:mm')} – {moment(selectedEvent.end).format('HH:mm')}
                            </p>
                          </div>
                          <p className="text-xl font-bold text-[#6355E4]">{formatPrice(selectedEvent.resource.price, selectedEvent.resource.currency)}</p>
                        </div>
                      </div>

                      <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                        <div className="flex items-center gap-2 mb-3">
                          <User size={16} className="text-[#6355E4]" />
                          <span className="font-semibold text-[#1E1E1E]">{t.admin.customer}</span>
                        </div>
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-9 h-9 rounded-full bg-[#6355E4] flex items-center justify-center text-white font-bold text-sm">
                            {selectedEvent.resource.customerName.charAt(0)}
                          </div>
                          <p className="font-medium text-[#1E1E1E]">{selectedEvent.resource.customerName}</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {selectedEvent.resource.customerEmail && (
                            <a href={`mailto:${selectedEvent.resource.customerEmail}`}
                              className="flex items-center gap-2 p-2 bg-white rounded-lg hover:bg-[#ECEBF2]/10 transition-colors text-sm">
                              <Mail size={14} className="text-[#6355E4]" />
                              <span className="truncate text-[#1E1E1E]">{selectedEvent.resource.customerEmail}</span>
                            </a>
                          )}
                          {selectedEvent.resource.customerPhone && (
                            <a href={`tel:${selectedEvent.resource.customerPhone}`}
                              className="flex items-center gap-2 p-2 bg-white rounded-lg hover:bg-[#ECEBF2]/10 transition-colors text-sm">
                              <Phone size={14} className="text-[#6355E4]" />
                              <span className="text-[#1E1E1E]">{selectedEvent.resource.customerPhone}</span>
                            </a>
                          )}
                        </div>
                      </div>

                      {selectedEvent.resource.customerNotes && (
                        <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                          <div className="flex items-center gap-2 mb-2">
                            <MessageCircle size={16} className="text-[#6355E4]" />
                            <span className="font-semibold text-[#1E1E1E]">{t.admin.calendarPage.notes}</span>
                          </div>
                          <p className="text-sm text-[#1E1E1E] italic">"{selectedEvent.resource.customerNotes}"</p>
                        </div>
                      )}

                      {/* Behandlungspaket + interne Kundennotiz */}
                      <BookingPackagePanel bookingId={selectedEvent.resource.id} refreshKey={selectedEvent.resource.status} />

                      {/* Farbkartei (nur Friseure) */}
                      <ColorRecordPanel bookingId={selectedEvent.resource.id} />

                      {/* Nails: Inspirationsfotos der Kundin */}
                      <InspirationPanel bookingId={selectedEvent.resource.id} />

                      {/* No-Show-Schutz: "Kommt", bestätigte Ausfallregel */}
                      <NoShowProtectionInfo booking={selectedEvent.resource} onChanged={() => loadEvents()} />

                      <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                        <p className="font-semibold text-[#1E1E1E] mb-3">{t.admin.calendarPage.updateStatus}</p>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { key: "Confirmed", label: t.admin.bookingStatus.confirmed, color: statusColors.Confirmed },
                            { key: "Completed", label: t.admin.bookingStatus.completed, color: statusColors.Completed },
                            { key: "Cancelled", label: t.admin.calendarPage.cancelAction, color: statusColors.Cancelled },
                            { key: "NoShow", label: t.admin.bookingStatus.noShow, color: statusColors.NoShow },
                          ].map(btn => (
                            <Button key={btn.key} size="sm"
                              style={{ backgroundColor: btn.color }}
                              className="text-white font-semibold text-xs"
                              onPress={() => handleStatusUpdate(btn.key)}
                              isLoading={updating}
                              isDisabled={selectedEvent.resource.status === btn.key
                                || !isStatusTransitionAllowed(selectedEvent.resource.status, btn.key)}>
                              {btn.label}
                            </Button>
                          ))}
                        </div>
                        {(selectedEvent.resource.status === "Completed" || selectedEvent.resource.status === "NoShow") && (
                          <p className="text-xs text-gb-textSecondary mt-2">{t.admin.bookingsPage.statusTerminalHint}</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
                      <div className="flex items-center gap-2 p-3 bg-white rounded-lg mb-3">
                        <Clock size={15} className="text-[#6b7280]" />
                        <span className="text-sm text-[#1E1E1E]">
                          {moment(selectedEvent?.start).format('DD.MM.YYYY')} · {moment(selectedEvent?.start).format('HH:mm')} – {moment(selectedEvent?.end).format('HH:mm')}
                        </span>
                      </div>
                      {selectedEvent?.resource.reason && (
                        <p className="text-sm text-gb-textSecondary px-1"><strong>{t.admin.calendarPage.reasonLabel}:</strong> {selectedEvent.resource.reason}</p>
                      )}
                    </div>
                  )}
                </ModalBody>
                <ModalFooter>
                  <Button 
                  variant="flat" 
                  className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold" 
                  startContent={<X size={14} />}
                  onPress={onClose}>
                    {t.close}
                  </Button>
                </ModalFooter>
              </>
            )}
          </ModalContent>
        </Modal>

        {/* Blocked Slot Modal */}
        <Modal
          isOpen={isBlockedSlotModalOpen}
          onClose={() => {
            setIsBlockedSlotModalOpen(false);
            setError(null);
            setIsRange(false);
            setSingleForm({ blockDate: "", startTime: "", endTime: "", reason: "" });
            setRangeForm({ fromDate: "", toDate: "", startTime: "", endTime: "", reason: "" });
          }}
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
                      <Ban size={16} className="text-white" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#1E1E1E]">{t.admin.calendarPage.blockSlot}</h2>
                      <p className="text-xs text-gb-textSecondary">{t.admin.calendarPage.blockSlotDesc}</p>
                    </div>
                  </div>
                </ModalHeader>
                <ModalBody>
                  <div className="space-y-4">
                    {error && (
                      <div className="flex items-center gap-2 p-3 bg-red-50 rounded-xl border border-red-200 text-red-600 text-sm">
                        <AlertCircle size={14} />{error}
                      </div>
                    )}

                    {/* Range toggle */}
                    <div className="flex items-center gap-3 p-3 bg-[#F6F5FA] rounded-xl border border-[#ECEBF2]/30">
                      <Switch
                        isSelected={isRange}
                        onValueChange={setIsRange}
                        color="primary"
                        size="sm"
                      />
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-[#1E1E1E]">{t.admin.calendarPage.dateRange}</p>
                        <p className="text-xs text-gb-textSecondary">{t.admin.calendarPage.dateRangeDesc}</p>
                      </div>
                      <CalendarRange size={18} className="text-gb-textSecondary" />
                    </div>

                    {/* Date(s) */}
                    {!isRange ? (
                      <Input
                        type="date"
                        label={t.admin.date}
                        isRequired
                        value={singleForm.blockDate}
                        onChange={(e) => setSingleForm(f => ({ ...f, blockDate: e.target.value }))}
                        min={moment().format('YYYY-MM-DD')}
                        classNames={{ inputWrapper: "bg-[#F6F5FA] border border-[#ECEBF2]/30 hover:border-[#6355E4] data-[focus=true]:border-[#6355E4]" }}
                      />
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          type="date"
                          label={t.admin.calendarPage.fromDate}
                          isRequired
                          value={rangeForm.fromDate}
                          onChange={(e) => setRangeForm(f => ({ ...f, fromDate: e.target.value }))}
                          min={moment().format('YYYY-MM-DD')}
                          classNames={{ inputWrapper: "bg-[#F6F5FA] border border-[#ECEBF2]/30 hover:border-[#6355E4] data-[focus=true]:border-[#6355E4]" }}
                        />
                        <Input
                          type="date"
                          label={t.admin.calendarPage.toDate}
                          isRequired
                          value={rangeForm.toDate}
                          onChange={(e) => setRangeForm(f => ({ ...f, toDate: e.target.value }))}
                          min={rangeForm.fromDate || moment().format('YYYY-MM-DD')}
                          classNames={{ inputWrapper: "bg-[#F6F5FA] border border-[#ECEBF2]/30 hover:border-[#6355E4] data-[focus=true]:border-[#6355E4]" }}
                        />
                      </div>
                    )}

                    {/* Times */}
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        type="time"
                        label={t.admin.calendarPage.fromTime}
                        isRequired
                        value={isRange ? rangeForm.startTime : singleForm.startTime}
                        onChange={(e) => isRange
                          ? setRangeForm(f => ({ ...f, startTime: e.target.value }))
                          : setSingleForm(f => ({ ...f, startTime: e.target.value }))
                        }
                        classNames={{ inputWrapper: "bg-[#F6F5FA] border border-[#ECEBF2]/30 hover:border-[#6355E4] data-[focus=true]:border-[#6355E4]" }}
                      />
                      <Input
                        type="time"
                        label={t.admin.calendarPage.toTime}
                        isRequired
                        value={isRange ? rangeForm.endTime : singleForm.endTime}
                        onChange={(e) => isRange
                          ? setRangeForm(f => ({ ...f, endTime: e.target.value }))
                          : setSingleForm(f => ({ ...f, endTime: e.target.value }))
                        }
                        classNames={{ inputWrapper: "bg-[#F6F5FA] border border-[#ECEBF2]/30 hover:border-[#6355E4] data-[focus=true]:border-[#6355E4]" }}
                      />
                    </div>

                    {/* Reason */}
                    <Input
                      label={t.admin.calendarPage.reasonOptional}
                      placeholder={t.admin.calendarPage.reasonPlaceholder}
                      value={isRange ? rangeForm.reason : singleForm.reason}
                      onChange={(e) => isRange
                        ? setRangeForm(f => ({ ...f, reason: e.target.value }))
                        : setSingleForm(f => ({ ...f, reason: e.target.value }))
                      }
                      classNames={{ inputWrapper: "bg-[#F6F5FA] border border-[#ECEBF2]/30 hover:border-[#6355E4] data-[focus=true]:border-[#6355E4]" }}
                    />
                  </div>
                </ModalBody>
                <ModalFooter className="gap-2">
                  <Button
                    variant="flat"
                    className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold"
                    onPress={onClose}
                    isDisabled={submittingBlocked}
                    startContent={<X size={14} />}
                  >
                    {t.cancel}
                  </Button>
                  <Button
                    className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                    onPress={handleCreateBlockedSlot}
                    isLoading={submittingBlocked}
                    startContent={!submittingBlocked && <Ban size={15} />}
                  >
                    {t.admin.calendarPage.blockAction}
                  </Button>
                </ModalFooter>
              </>
            )}
          </ModalContent>
        </Modal>

        {/* Manual Booking Modal */}
        <Modal
          isOpen={isManualBookingModalOpen}
          onClose={() => { setIsManualBookingModalOpen(false); resetManualBookingForm(); }}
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
                      <Plus size={18} className="text-white" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#1E1E1E]">{t.admin.calendarPage.manualBooking}</h2>
                      {selectedSlot && <p className="text-xs text-gb-textSecondary">{moment(selectedSlot.start).format('DD.MM.YYYY')}</p>}
                    </div>
                  </div>
                </ModalHeader>
                <ModalBody>
                  {success && createdBooking ? (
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
      <p className="text-xl font-bold text-[#6355E4]">{formatPrice(createdBooking.booking.price, createdBooking.booking.currency)} </p>
    </div>
  </div>

  <div className="p-5 border-b-2 border-[#ECEBF2]/20">
    <div className="flex items-center gap-2 mb-3">
      <div className="w-7 h-7 rounded-lg bg-[#6355E4]/10 flex items-center justify-center">
        <CalendarIconLucide size={16} className="text-[#6355E4]" />
      </div>
      <span className="font-semibold text-[#1E1E1E] text-sm uppercase tracking-wide">{t.admin.calendarPage.dateAndTime}</span>
    </div>
    <div className="space-y-2">
      <p className="text-[#1E1E1E] font-medium">
        {new Date(createdBooking.booking.bookingDate).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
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
                  ) : (
                    <div className="space-y-4">
                      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">{error}</div>}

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
          onClick={() => {
            setSelectedEmployeeId(emp.id);
            setBookingForm({ ...bookingForm, serviceId: '' }); // Reset service selection
            loadServicesForEmployee(emp.id);
          }}
          className={`text-left p-3 rounded-xl border-2 transition-all ${
            selectedEmployeeId === emp.id
              ? 'border-[#6355E4] bg-[#6355E4]/5'
              : 'border-[#ECEBF2]/30 bg-white hover:border-[#6355E4]/30'
          }`}
        >
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
              selectedEmployeeId === emp.id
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
                  service.description?.toLowerCase().includes(searchTerm.toLowerCase())
                )
                .map(service => (
                  <button
                    key={service.id}
                    className="w-full text-left p-3 hover:bg-[#F6F5FA] transition-colors border-b border-[#ECEBF2]/10 last:border-0"
                    onClick={() => {
                      setBookingForm({ ...bookingForm, serviceId: service.id });
                      setManualHairLength('');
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

                      <AdminAddOnPicker
                        serviceId={bookingForm.serviceId}
                        employeeId={selectedEmployeeId}
                        value={manualExtras}
                        onChange={(ids) => { setManualExtras(ids); setBookingForm((f) => ({ ...f, startTime: '' })); }}
                        disabled={submitting}
                      />

                      {/* Friseur: Haarlänge (nur bei Leistungen mit Preis nach Haarlänge) */}
                      {hairOptions[bookingForm.serviceId]?.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-[#1E1E1E] mb-1.5">Haarlänge *</p>
                          <div className="grid grid-cols-3 gap-2">
                            {hairOptions[bookingForm.serviceId].map((o) => (
                              <button key={o.key} type="button"
                                onClick={() => { setManualHairLength(o.key); setBookingForm((f) => ({ ...f, startTime: '' })); }}
                                className={`rounded-lg border px-2 py-2 text-left text-xs ${manualHairLength === o.key ? 'border-[#6355E4] bg-[#6355E4]/5' : 'border-[#ECEBF2] hover:border-[#6355E4]/40'}`}>
                                <span className="block font-semibold text-[#1E1E1E]">{o.label}</span>
                                <span className="block text-gb-textSecondary">{o.durationMinutes} Min. · {formatPrice(o.price, selectedService?.currency ?? 'EUR')}</span>
                              </button>
                            ))}
                          </div>
                        </div>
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
                            isRequired
                            isDisabled={submitting}
                            classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/30" }}
                          />
                          <Input
                            label={t.admin.calendarPage.lastName}
                            placeholder={t.admin.calendarPage.lastNamePlaceholder}
                            value={bookingForm.lastName}
                            onChange={(e) => setBookingForm({ ...bookingForm, lastName: e.target.value })}
                            isRequired
                            isDisabled={submitting}
                            classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/30" }}
                          />
                          <Input
                            label={t.admin.calendarPage.emailOptional}
                            type="email"
                            value={bookingForm.email}
                            onChange={(e) => setBookingForm({ ...bookingForm, email: e.target.value })}
                            isDisabled={submitting}
                            classNames={{ inputWrapper: "bg-white border border-[#ECEBF2]/30" }}
                          />
                          <Input
                            label={t.admin.calendarPage.phoneOptional}
                            type="tel"
                            value={bookingForm.phone}
                            onChange={(e) => setBookingForm({ ...bookingForm, phone: e.target.value })}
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
                          <p className="text-lg font-bold text-[#6355E4]">{formatPrice(selectedService.price, selectedService.currency)}</p>
                        </div>
                      )}
                    </div>
                  )}
                </ModalBody>
                <ModalFooter>
                  <Button
                    variant="flat"
                    className="bg-white border border-[#ECEBF2]/40 text-[#1E1E1E] font-semibold"
                    onPress={onClose}
                    startContent={<X size={14} />}
                    isDisabled={submitting}
                  >
                    {success ? t.close : t.cancel}
                  </Button>
                  {!success && !createdBooking && (
                    <Button
                      className="bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold shadow-lg shadow-[#6355E4]/20"
                      onPress={handleCreateManualBooking}
                      isLoading={submitting}
                      isDisabled={!bookingForm.serviceId || !bookingForm.bookingDate || !bookingForm.startTime || !bookingForm.firstName || !bookingForm.lastName}
                      endContent={<ChevronRight size={18} />}
                    >
                      {t.admin.calendarPage.createBooking}
                    </Button>
                  )}
                </ModalFooter>
              </>
            )}
          </ModalContent>
        </Modal>
      </div>
      {confirmDialogNode}
      <Modal isOpen={!!pendingMove} onClose={() => !moving && setPendingMove(null)} size="md" classNames={modalClassNames}>
        <ModalContent>
          {pendingMove && (
            <>
              <ModalHeader className="flex items-center gap-2"><Clock size={18} className="text-[#6355E4]" /> Termin verschieben</ModalHeader>
              <ModalBody>
                <p className="text-sm font-medium text-[#1E1E1E]">{pendingMove.event.resource.customerName} · {pendingMove.event.resource.serviceName}</p>
                <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm" data-testid="move-summary">
                  <span className="text-gb-textSecondary">Bisher</span>
                  <span className="line-through text-gb-textSecondary">{moment(pendingMove.event.start).format('dd, DD.MM.YYYY · HH:mm')} Uhr</span>
                  <span className="text-gb-textSecondary">Neu</span>
                  <span className="font-semibold text-[#1E1E1E]">{moment(pendingMove.start).format('dd, DD.MM.YYYY · HH:mm')} Uhr</span>
                </div>
                {!isEmployee && employees.length > 1 && (
                  <Select
                    label="Person"
                    size="sm"
                    selectedKeys={pendingMove.employeeId ? [pendingMove.employeeId] : []}
                    onChange={(e) => setPendingMove((m) => m && { ...m, employeeId: e.target.value })}
                    classNames={{ trigger: "bg-white border border-[#ECEBF2]/30" }}
                  >
                    {employees.map((emp) => <SelectItem key={emp.id} value={emp.id}>{emp.name}</SelectItem>)}
                  </Select>
                )}
                {pendingMove.event.resource.customerEmail ? (
                  <label className="flex items-start gap-2.5 cursor-pointer text-sm">
                    <input type="checkbox" checked={pendingMove.notify}
                      onChange={(e) => setPendingMove((m) => m && { ...m, notify: e.target.checked })}
                      className="mt-0.5 h-4 w-4 accent-[#6355E4]" />
                    <span>Kundin per E-Mail über die neue Zeit informieren</span>
                  </label>
                ) : (
                  <p className="text-xs text-gb-textSecondary">Keine E-Mail-Adresse hinterlegt – bitte die Kundin selbst informieren.</p>
                )}
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={() => setPendingMove(null)} isDisabled={moving}>Abbrechen</Button>
                <Button className="bg-[#6355E4] text-white" onPress={() => submitMove(false)} isLoading={moving}>Verschieben</Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
      <Modal isOpen={isFeedModalOpen} onClose={() => setIsFeedModalOpen(false)} size="lg" scrollBehavior="inside">
        <ModalContent>
          <ModalHeader className="flex items-center gap-2"><CalendarArrowDown size={18} className="text-[#6355E4]" /> Kalender-Abo</ModalHeader>
          <ModalBody className="pb-6">
            {isFeedModalOpen && <CalendarFeedPanel />}
          </ModalBody>
        </ModalContent>
      </Modal>
    </div>
  );
}
