"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ArrowLeft } from "lucide-react";
import { useRouter, useParams } from "next/navigation";

import { ServiceSelector } from "@/components/booking/ServiceSelector";
import { EmployeeSelector } from "@/components/booking/EmployeeSelector";
import { LocationSelector } from "@/components/booking/LocationSelector";
import { DateTimePicker } from "@/components/booking/DateTimePicker";
import { ContactForm } from "@/components/booking/ContactForm";
import { HairLengthDialog } from "@/components/booking/HairLengthDialog";
import { HealthQuestionsDialog } from "@/components/booking/HealthQuestionsDialog";
import { healthQuestionsApi, type HealthQuestion } from "@/lib/api/healthQuestions";
import { serviceExtrasApi } from "@/lib/api/serviceExtras";
import { bookingRequestsApi } from "@/lib/api/bookingRequests";
import { hairLengthApi, type HairLengthKey, type HairLengthOption } from "@/lib/api/hairLength";
import { WaitlistPanel } from "@/components/booking/WaitlistPanel";
import { AddOnPanel } from "@/components/booking/AddOnPanel";

import {
  getServices,
  getLocations,
  getAvailability,
  getEmployeesByService,
  createBooking,
  getAddOns,
  type AddOnService,
  type Service,
  type TimeSlot,
  type CustomerInfo,
  type Employee,
  type Location,
} from "@/lib/api/booking";
import { BookingEvents } from "@/lib/tracking";
import { LanguageProvider, useTranslation } from "@/lib/i18n/LanguageContext";
import { getPublicFinderBootstrap } from "@/lib/api/ai-finder";

const FONT_QUERY: Record<string, string> = {
  playfair:   "Playfair+Display:wght@400;600;700",
  montserrat: "Montserrat:wght@400;600;700",
  "dm-serif": "DM+Serif+Display",
  josefin:    "Josefin+Sans:wght@400;600;700",
};
const FONT_FAMILY: Record<string, string> = {
  inter:      "Inter, sans-serif",
  playfair:   "'Playfair Display', serif",
  montserrat: "'Montserrat', sans-serif",
  "dm-serif": "'DM Serif Display', serif",
  josefin:    "'Josefin Sans', sans-serif",
};

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}
function lighten(hex: string, amount = 0.85) {
  try {
    const { r, g, b } = hexToRgb(hex);
    return `rgb(${Math.round(r+(255-r)*amount)},${Math.round(g+(255-g)*amount)},${Math.round(b+(255-b)*amount)})`;
  } catch { return "#F6F5FA"; }
}
function getBorderRadius(style?: string) {
  if (style === "pill")   return "9999px";
  if (style === "square") return "4px";
  return "16px";
}

export default function TenantBookingPage() {
  return (
    <LanguageProvider>
      <BookingPageInner />
    </LanguageProvider>
  );
}

function BookingPageInner() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { lang, setLang, t } = useTranslation();
  const [waitlistToken, setWaitlistToken] = useState<string | undefined>();
  // Personal treatment-package link (?serviceId=…&packageToken=…). Only validity + service are
  // ever fetched for it — never customer data (the link may be forwarded).
  const [packageToken, setPackageToken] = useState<string | undefined>();
  const [packageLinkState, setPackageLinkState] = useState<'none' | 'valid' | 'invalid'>('none');
  // "Freunde machen Freude" (?ref=CODE). Only forwarded — the server decides whether it counts.
  const [referralCode, setReferralCode] = useState<string | undefined>();
  const [currentStep, setCurrentStep] = useState(1);
  // Switching steps (service → employee → date/time → contact) never reset scroll position —
  // on mobile, if the previous step had been scrolled down, the new step's heading could land
  // underneath the sticky header instead of at the top of the viewport. A leftover error from
  // an earlier step (e.g. a failed availability reload) also used to follow the customer all
  // the way to the contact step, since `error` is a single page-wide state with nothing
  // step-scoped about when it gets cleared — reset it here too.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setError(null);
  }, [currentStep]);
  const [tenantName, setTenantName] = useState<string>('');
  const [primaryColor, setPrimaryColor] = useState<string>('#6355E4');
  const [tenantAddress, setTenantAddress] = useState<string | null>(null);
  const [tenantPrivacyUrl, setTenantPrivacyUrl] = useState<string | null>(null);
  const [fontFamily, setFontFamily] = useState<string>('inter');
  const [buttonStyle, setButtonStyle] = useState<string>('rounded');
  const [bookingTheme, setBookingTheme] = useState<string>('light');
  const [serviceLayout, setServiceLayout] = useState<string>('list');
  const [showPrices, setShowPrices] = useState<boolean>(true);

  const [services, setServices] = useState<Service[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [locationsLoaded, setLocationsLoaded] = useState(false);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  // Friseur: price & duration by hair length (API HairLengthRules). Options per service id.
  const [hairOptions, setHairOptions] = useState<Record<string, HairLengthOption[]>>({});
  const [hairLength, setHairLength] = useState<HairLengthKey | null>(null);
  const [pendingLengthService, setPendingLengthService] = useState<Service | null>(null);
  // Beauty: health questions per service (API HealthQuestionRules).
  const [healthQuestions, setHealthQuestions] = useState<Record<string, HealthQuestion[]>>({});
  const [studioPhone, setStudioPhone] = useState<string | null>(null);
  const [pendingHealthService, setPendingHealthService] = useState<Service | null>(null);
  const [healthAnswers, setHealthAnswers] = useState<Record<string, boolean> | null>(null);
  // Minimum age per service (e.g. tattoos 18+), confirmed in the contact step.
  const [minimumAges, setMinimumAges] = useState<Record<string, number>>({});
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  // No-Show-Schutz: the studio's cancellation / no-show rule to tick (null = no checkbox).
  const [requiredPolicy, setRequiredPolicy] = useState<string | null>(null);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  // Tattoo: "Anfrage stellen" instead of booking directly.
  const [requestsEnabled, setRequestsEnabled] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  // Kombi-Termin: plain services booked right after the main one, same person (API MultiServiceRules).
  const [addOns, setAddOns] = useState<AddOnService[]>([]);
  const [maxExtras, setMaxExtras] = useState(0);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [noSlotsMessage, setNoSlotsMessage] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo>({
    firstName: "", lastName: "", email: "", phone: "",
  });
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  // Only Pro/Agency/Trial studios offer reminder emails (API RecallGate → info.remindersOptIn).
  const [remindersOptIn, setRemindersOptIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [finderEnabled, setFinderEnabled] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setWaitlistToken(params.get("waitlistToken") ?? undefined);
    const ref = params.get("ref");
    if (ref && /^[A-Za-z0-9]{4,16}$/.test(ref)) setReferralCode(ref.toUpperCase());
  }, []);

  useEffect(() => {
    if (!slug) return;
    const token = new URLSearchParams(window.location.search).get("packageToken");
    if (!token) return;
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/public/${slug}/package-link/${encodeURIComponent(token)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.valid) { setPackageToken(token); setPackageLinkState('valid'); }
        else setPackageLinkState('invalid');
      })
      .catch(() => setPackageLinkState('invalid'));
  }, [slug]);

  useEffect(() => {
    if (!slug) return;

    const apiBase = process.env.NEXT_PUBLIC_API_URL;

    fetch(`${apiBase}/booking/${slug}/info`)
      .then((r) => {
        if (r.status === 404) { setNotFound(true); return null; }
        if (r.status === 423) { setUnavailable(true); return null; }
        if (!r.ok) throw new Error("Booking page could not be loaded");
        return r.json();
      })
      .then((info) => {
        if (!info) return;
        setTenantName(info.companyName ?? info.name ?? slug);
        if (info.primaryColor) setPrimaryColor(info.primaryColor);
        if (info.address) setTenantAddress(info.address);
        if (info.privacyUrl) setTenantPrivacyUrl(info.privacyUrl);
        setRemindersOptIn(info.remindersOptIn === true);
        setRequiredPolicy(typeof info.requiredPolicy === 'string' && info.requiredPolicy ? info.requiredPolicy : null);
        try {
          const cfg = typeof info.linktreeConfig === 'string'
            ? JSON.parse(info.linktreeConfig)
            : info.linktreeConfig ?? {};
          if (cfg.fontFamily) setFontFamily(cfg.fontFamily);
          if (cfg.buttonStyle) setButtonStyle(cfg.buttonStyle);
          if (cfg.bookingTheme) setBookingTheme(cfg.bookingTheme);
          if (cfg.serviceLayout) setServiceLayout(cfg.serviceLayout);
          if (cfg.showPrices !== undefined) setShowPrices(cfg.showPrices);
        } catch {}
      })
      .catch(() => setTenantName(slug));

    getLocations(slug)
      .then((locs) => {
        setLocations(locs);
        // Only fetch services immediately when there's ≤1 location — a multi-location
        // tenant's customer must pick a location first, which then filters the service list.
        if (locs.length <= 1) {
          getServices(slug)
            .then(setServices)
            .catch(() => setError(t.booking.errorLoadServices));
        }
      })
      .catch(() => {
        // Locations endpoint failing must never block booking — fall back to the
        // unfiltered, pre-multi-location behavior.
        getServices(slug)
          .then(setServices)
          .catch(() => setError(t.booking.errorLoadServices));
      })
      .finally(() => setLocationsLoaded(true));
  }, [slug, t.booking.errorLoadServices]);

  const hasMultipleLocations = locations.length > 1;
  const stepOffset = hasMultipleLocations ? 1 : 0;
  const TOTAL_STEPS = 4 + stepOffset;

  const handleLocationSelect = (location: Location) => {
    setSelectedLocation(location);
    setServices([]);
    setSelectedService(null);
    getServices(slug, location.id)
      .then(setServices)
      .catch(() => setError(t.booking.errorLoadServices));
  };

  useEffect(() => {
    if (!slug) return;
    // Fail closed: only show the finder promo banner once we've confirmed the tenant
    // actually has it enabled — otherwise every tenant's booking page would advertise
    // a feature that dead-ends for most of them.
    getPublicFinderBootstrap(slug)
      .then((data) => setFinderEnabled(data.enabled))
      .catch(() => setFinderEnabled(false));
    hairLengthApi.getPublic(slug)
      .then((data) => setHairOptions(data.enabled ? data.services : {}))
      .catch(() => setHairOptions({}));
    bookingRequestsApi.publicInfo(slug).then((d) => setRequestsEnabled(d.enabled)).catch(() => setRequestsEnabled(false));
    serviceExtrasApi.getPublic(slug)
      .then((data) => setMinimumAges(data.minimumAge ?? {}))
      .catch(() => setMinimumAges({}));
    healthQuestionsApi.getPublic(slug)
      .then((data) => { setHealthQuestions(data.enabled ? data.services : {}); setStudioPhone(data.phone); })
      .catch(() => setHealthQuestions({}));
  }, [slug]);

  // Add-ons follow the main service; a package/waitlist link books exactly one service.
  useEffect(() => {
    setExtraIds([]);
    setAddOns([]);
    if (!slug || !selectedService || packageToken || waitlistToken) return;
    let cancelled = false;
    getAddOns(selectedService.id, slug).then((data) => {
      if (cancelled) return;
      setAddOns(data.services);
      setMaxExtras(data.maxExtras);
    });
    return () => { cancelled = true; };
  }, [slug, selectedService?.id, packageToken, waitlistToken]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedExtras = extraIds
    .map((id) => addOns.find((a) => a.id === id))
    .filter((a): a is AddOnService => !!a);

  const handleExtrasChange = (ids: string[]) => {
    setExtraIds(ids);
    // Another combination may need another person and always another length of slot.
    setSelectedEmployee(null);
    setAvailableSlots([]);
    setSelectedDate(null);
    setSelectedTime(null);
  };

  // The service as actually booked: price and duration of the chosen hair length.
  const lengthOption = selectedService && hairLength ? hairOptions[selectedService.id]?.find((o) => o.key === hairLength) : undefined;
  const effectiveService: Service | null = selectedService && lengthOption
    ? { ...selectedService, price: lengthOption.price, durationMinutes: lengthOption.durationMinutes, name: `${selectedService.name} (${lengthOption.label})` }
    : selectedService;
  // …plus the add-ons: one appointment covering all of them.
  const bookedService: Service | null = effectiveService && selectedExtras.length
    ? {
        ...effectiveService,
        name: [effectiveService.name, ...selectedExtras.map((a) => a.name)].join(" + "),
        durationMinutes: effectiveService.durationMinutes + selectedExtras.reduce((sum, a) => sum + a.durationMinutes, 0),
        price: effectiveService.price + selectedExtras.reduce((sum, a) => sum + a.price, 0),
      }
    : effectiveService;

  const handleLoadSlots = async (date: string, employeeId?: string) => {
    if (!selectedService) return;
    const empId = employeeId || selectedEmployee?.id;
    if (!empId) return;
    setLoadingSlots(true);
    setSelectedTime(null);
    try {
      const data = await getAvailability(selectedService.id, date, empId, slug, waitlistToken, hairLength ?? undefined, extraIds);
      setAvailableSlots(data.availableSlots);
      setNoSlotsMessage(data.message ?? null);
      setError(null); // clear a stale availability error from an earlier failed attempt
      BookingEvents.dateSelected(date);
    } catch {
      setError(t.booking.errorLoadAvailability);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleServiceSelect = (service: Service) => {
    if (hairOptions[service.id]?.length) {
      // Ask for the hair length first; the service is only selected once a length is chosen.
      setPendingLengthService(service);
      return;
    }
    if (healthQuestions[service.id]?.length) {
      // Beauty: answer the health questions first; any "Ja" → contact the studio instead.
      setPendingHealthService(service);
      return;
    }
    setHealthAnswers(null);
    setHairLength(null);
    setSelectedService(service);
    BookingEvents.serviceSelected(service.name, service.price);
  };

  const handleHairLengthSelect = (key: HairLengthKey) => {
    const service = pendingLengthService;
    setPendingLengthService(null);
    if (!service) return;
    setHairLength(key);
    setSelectedService(service);
    setSelectedTime(null);
    const option = hairOptions[service.id]?.find((o) => o.key === key);
    BookingEvents.serviceSelected(service.name, option?.price ?? service.price);
  };

  // Handoff from the chat assistant widget (components/booking/ChatbotWidget.tsx), which links
  // here as /book?serviceId=... after recommending a service — auto-selects it and skips
  // straight to the next step instead of making the customer pick it again from the list.
  //
  // The waitlist notification email (EmailService.SendWaitlistNotificationAsync) links here with
  // the same serviceId param plus waitlistToken, date, time and employeeId — the slot is reserved
  // server-side for exactly 15 minutes, so this pre-fills employee/date/time too and jumps
  // straight to the contact step instead of dropping the customer on the current week's date
  // picker with no indication of which slot (or that any slot) is reserved for them.
  useEffect(() => {
    if (services.length === 0 || selectedService) return;
    const params = new URLSearchParams(window.location.search);
    const preselectServiceId = params.get("serviceId");
    if (!preselectServiceId) return;
    const match = services.find((s) => s.id === preselectServiceId);
    if (!match) return;

    handleServiceSelect(match);

    const token = params.get("waitlistToken");
    const date = params.get("date");
    const time = params.get("time");
    const employeeId = params.get("employeeId");
    if (!token || !date || !time) {
      // "Wie immer" from the Studio-Pass: same person as last time → straight to the date picker.
      if (employeeId && !hairOptions[match.id]?.length && !healthQuestions[match.id]?.length) {
        getEmployeesByService(match.id, slug)
          .then((employees) => {
            const employee = employees.find((e) => e.id === employeeId);
            if (employee) { setSelectedEmployee(employee); setCurrentStep(3 + stepOffset); }
            else setCurrentStep(2 + stepOffset);
          })
          .catch(() => setCurrentStep(2 + stepOffset));
        return;
      }
      setCurrentStep(2 + stepOffset);
      return;
    }

    (async () => {
      try {
        const employees = await getEmployeesByService(match.id, slug);
        const employee = (employeeId && employees.find((e) => e.id === employeeId)) || employees[0];
        if (!employee) { setCurrentStep(2 + stepOffset); return; }
        setSelectedEmployee(employee);

        const availability = await getAvailability(match.id, date, employee.id, slug, token);
        setAvailableSlots(availability.availableSlots);
        setSelectedDate(date);
        setSelectedTime(time);
        setCurrentStep(4 + stepOffset);
      } catch {
        // Reservation lookup failed (e.g. token already expired) — fall back to the normal
        // flow with just the service pre-selected rather than leaving the page stuck.
        setCurrentStep(2 + stepOffset);
      }
    })();
  }, [services, stepOffset]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleEmployeeSelect = (employee: Employee) => {
    if (selectedEmployee?.id !== employee.id) {
      setAvailableSlots([]);
      setSelectedDate(null);
      setSelectedTime(null);
    }
    setSelectedEmployee(employee);
  };

  const handleSubmit = async () => {
    setSubmitAttempted(true);
    if (!selectedService || !selectedDate || !selectedTime) {
      setError(t.booking.errorFillRequired);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!privacyAccepted) {
      setError(t.booking.errorPrivacy);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (selectedService && minimumAges[selectedService.id] && !ageConfirmed) {
      setError(`Bitte bestätige, dass du mindestens ${minimumAges[selectedService.id]} Jahre alt bist.`);
      return;
    }
    if (requiredPolicy && !policyAccepted) {
      setError('Bitte bestätige die Storno- und Ausfallregel des Studios.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!customerInfo.firstName.trim() || !customerInfo.lastName.trim() ||
        !customerInfo.email.trim() || !customerInfo.phone.trim()) {
      setError(t.booking.errorFillAllRequired);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!emailRegex.test(customerInfo.email.trim())) {
      setError(t.booking.errorInvalidEmail);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const booking = await createBooking({
        serviceId: selectedService.id,
        bookingDate: selectedDate,
        startTime: selectedTime,
        customer: customerInfo,
        employeeId: selectedEmployee?.id ?? null,
        waitlistToken,
        packageToken,
        referralCode,
        marketingConsent: remindersOptIn && marketingConsent,
        hairLength: hairLength ?? undefined,
        healthAnswers: healthAnswers ?? undefined,
        ageConfirmed,
        policyAccepted: requiredPolicy ? policyAccepted : undefined,
        extraServiceIds: extraIds.length ? extraIds : undefined,
      }, slug);
      BookingEvents.bookingCompleted(booking.bookingNumber, bookedService?.name ?? selectedService.name, bookedService?.price ?? selectedService.price, {}, selectedService.currency);
      router.push(`/booking/confirmation/${booking.id}?slug=${slug}`);
    } catch (err: unknown) {
      const responseMessage = err instanceof Error ? err.message : undefined;
      setError(lang === "de" ? (responseMessage || t.booking.errorBooking) : t.booking.errorBooking);
    } finally {
      setSubmitting(false);
    }
  };

  const next = () => setCurrentStep((s) => Math.min(s + 1, TOTAL_STEPS));
  const back = () => setCurrentStep((s) => Math.max(s - 1, 1));

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center p-8">
          <p className="text-2xl font-bold text-gray-800 mb-2">{t.booking.bookingSystemNotFound}</p>
          <p className="text-gray-500">{t.booking.bookingSystemNotFoundDesc} <span className="font-mono">/booking/{slug}</span> {t.booking.bookingSystemNotFoundDesc2}</p>
        </div>
      </div>
    );
  }

  if (unavailable) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md text-center p-8">
          <p className="text-2xl font-bold text-gray-800 mb-2">{t.booking.unavailableTitle}</p>
          <p className="text-gray-500">{t.booking.unavailableDesc}</p>
        </div>
      </div>
    );
  }

  const bgStyle = (() => {
    if (bookingTheme === 'dark') return { background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)' };
    if (bookingTheme === 'branded') return { background: `linear-gradient(135deg, ${lighten(primaryColor, 0.82)} 0%, ${lighten(primaryColor, 0.92)} 60%, #ffffff 100%)` };
    return { background: `linear-gradient(135deg, ${lighten(primaryColor, 0.88)} 0%, ${lighten(primaryColor, 0.94)} 60%, #ffffff 100%)` };
  })();
  const isDark = bookingTheme === 'dark';
  const fontStyle = { fontFamily: FONT_FAMILY[fontFamily] ?? FONT_FAMILY.inter };
  const now = new Date();
  const today = now.toISOString().split("T")[0];
  const currentTime = now.toTimeString().slice(0, 5);
  const hasBookableSlot = availableSlots.some(
    (slot) =>
      slot.isAvailable &&
      (selectedDate !== today || slot.startTime > currentTime),
  );

  return (
    <div className="min-h-screen" style={{ ...bgStyle, ...fontStyle }}>
      {FONT_QUERY[fontFamily] && (
        // eslint-disable-next-line @next/next/no-head-element
        <link
          rel="stylesheet"
          href={`https://fonts.googleapis.com/css2?family=${FONT_QUERY[fontFamily]}&display=swap`}
        />
      )}
      {/* Header */}
      <div className={`border-b sticky top-0 z-10 backdrop-blur-sm ${isDark ? 'border-white/10 bg-black/40' : 'border-gray-100 bg-white/80'}`}>
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          <button
            onClick={() => router.push(`/booking/${slug}`)}
            className={`flex items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-70 flex-shrink-0 ${isDark ? 'text-white/70' : 'text-gray-500'}`}
            title={`${t.back} ${tenantName || slug}`}
          >
            <ArrowLeft size={15} />
            <span className="hidden sm:inline">{t.back}</span>
          </button>
          <div className="flex-1">
            <p className={`font-bold text-sm leading-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>
              {tenantName || slug}
            </p>
            <p className={`text-xs ${isDark ? 'text-white/50' : 'text-gray-400'}`}>{t.booking.onlineBooking}</p>
          </div>
          {/* Language toggle */}
          <button
            onClick={() => setLang(lang === "de" ? "en" : "de")}
            className={`flex-shrink-0 text-xs font-bold px-2.5 py-1.5 rounded-full border transition-all ${
              isDark
                ? 'border-white/20 text-white/70 hover:bg-white/10'
                : 'border-gray-200 text-gray-500 hover:bg-gray-50'
            }`}
          >
            {lang === "de" ? "EN" : "DE"}
          </button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8 sm:py-10">
        {finderEnabled && (
          <div className={`mb-5 rounded-xl border p-3 flex items-center justify-between gap-3 ${isDark ? 'border-white/15 bg-white/5' : 'border-[#DAD7F8] bg-[#F4F2FF]'}`}>
            <div>
              <p className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-[#2D2568]'}`}>{t.booking.finderTitle}</p>
              <p className={`text-xs ${isDark ? 'text-white/70' : 'text-[#5E55A3]'}`}>{t.booking.finderDesc}</p>
            </div>
            <button
              onClick={() => router.push(`/booking/${slug}/finder`)}
              className="rounded-lg px-3 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: primaryColor }}
            >
              {t.booking.finderStart}
            </button>
          </div>
        )}

        {/* Step indicators */}
        {(() => {
          const stepLabels = hasMultipleLocations
            ? [t.booking.locationStep, ...t.booking.stepLabels]
            : t.booking.stepLabels;
          return (
            <div className="mb-8 flex justify-center items-start gap-2 sm:gap-3">
              {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((step) => (
                <div key={step} className="flex items-start">
                  <div className="flex flex-col items-center gap-1.5">
                    <div
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 ${
                        currentStep > step
                          ? "text-white"
                          : currentStep === step
                          ? "text-white ring-4 ring-opacity-20"
                          : isDark ? "bg-white/10 text-white/40" : "text-gb-textSecondary"
                      }`}
                      style={currentStep >= step
                        ? { backgroundColor: primaryColor }
                        : isDark ? {} : { backgroundColor: lighten(primaryColor, 0.82) }}
                    >
                      {currentStep > step ? <Check size={18} /> : step}
                    </div>
                    <p className={`text-[10px] sm:text-xs font-medium text-center leading-tight transition-colors ${
                      isDark
                        ? currentStep === step ? 'text-white' : 'text-white/40'
                        : currentStep === step ? 'text-gray-700' : currentStep > step ? 'text-gray-400' : 'text-gray-300'
                    }`}>
                      {stepLabels[step - 1]}
                    </p>
                  </div>
                  {step < TOTAL_STEPS && (
                    <div
                      className="w-6 sm:w-10 h-1 mx-1 sm:mx-2 rounded transition-all mt-4 sm:mt-[18px] flex-shrink-0"
                      style={{ backgroundColor: currentStep > step ? primaryColor : isDark ? 'rgba(255,255,255,0.1)' : lighten(primaryColor, 0.75) }}
                    />
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-6 p-4 bg-red-50 border-2 border-red-200 rounded-xl text-red-700 text-sm"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {packageLinkState === 'valid' && (
          <div
            style={{ borderRadius: getBorderRadius(buttonStyle), borderColor: `${primaryColor}55`, backgroundColor: `${primaryColor}0f` }}
            className="mb-6 border px-4 py-3 text-sm"
            data-testid="package-link-banner"
          >
            <p className="font-semibold">{t.packages.publicBanner}</p>
            <p className="opacity-80">{t.packages.publicBannerText}</p>
          </div>
        )}
        {referralCode && !packageToken && (
          <div
            style={{ borderRadius: getBorderRadius(buttonStyle), borderColor: `${primaryColor}55`, backgroundColor: `${primaryColor}0f` }}
            className="mb-6 border px-4 py-3 text-sm"
            data-testid="referral-banner"
          >
            <p className="font-semibold">{t.studioPass.refBanner}</p>
            <p className="opacity-80">{t.studioPass.refBannerText}</p>
          </div>
        )}
        {packageLinkState === 'invalid' && (
          <div
            style={{ borderRadius: getBorderRadius(buttonStyle) }}
            className="mb-6 bg-amber-50 border border-amber-200 text-amber-900 text-sm px-4 py-3"
            data-testid="package-link-invalid"
          >
            {t.packages.publicInvalid}
          </div>
        )}

        <div
          className={`shadow-2xl p-5 sm:p-8 ${isDark ? 'bg-white/10 backdrop-blur-md ring-1 ring-white/10' : 'bg-white ring-1'}`}
          style={{
            borderRadius: getBorderRadius(buttonStyle),
            boxShadow: isDark ? '0 25px 60px rgba(0,0,0,0.5)' : undefined,
            ...(isDark ? {} : { '--tw-ring-color': `${primaryColor}33` } as any),
          }}
        >
          {!locationsLoaded ? (
            <div className="flex justify-center py-16">
              <span
                className="w-8 h-8 border-2 rounded-full animate-spin"
                style={{ borderColor: lighten(primaryColor, 0.82), borderTopColor: primaryColor }}
              />
            </div>
          ) : (
          <AnimatePresence mode="wait">
            {currentStep === 1 && hasMultipleLocations && (
              <motion.div key="step-location" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <LocationSelector
                  locations={locations}
                  selectedLocation={selectedLocation}
                  onSelect={handleLocationSelect}
                  onNext={next}
                  primaryColor={primaryColor}
                  title={t.booking.chooseLocation}
                  subtitle={t.booking.stepOf.replace('{current}', '1').replace('{total}', String(TOTAL_STEPS))}
                />
              </motion.div>
            )}
            {currentStep === 1 + stepOffset && (
              <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                {requestsEnabled && (
                  <a href={`/booking/${slug}/anfrage`} className="mb-4 flex items-center justify-between gap-3 rounded-xl border-2 border-dashed px-4 py-3 text-sm"
                    style={{ borderColor: primaryColor, color: primaryColor }}>
                    <span><span className="font-semibold">Eigene Tattoo-Idee?</span> Schick uns eine Anfrage mit Referenzbildern.</span>
                    <span className="font-semibold whitespace-nowrap">Anfrage stellen →</span>
                  </a>
                )}
                <ServiceSelector
                  services={services}
                  selectedService={effectiveService}
                  onSelect={handleServiceSelect}
                  onNext={next}
                  tenantSlug={slug}
                  primaryColor={primaryColor}
                  lengthPricedIds={Object.keys(hairOptions)}
                />
              </motion.div>
            )}
            {currentStep === 2 + stepOffset && (
              <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <AddOnPanel
                  addOns={addOns}
                  maxExtras={maxExtras}
                  selectedIds={extraIds}
                  onChange={handleExtrasChange}
                  primaryColor={primaryColor}
                  showPrices={showPrices}
                  isDark={isDark}
                />
                <EmployeeSelector
                  selectedEmployee={selectedEmployee}
                  onSelect={handleEmployeeSelect}
                  onNext={next}
                  onBack={back}
                  selectedService={bookedService}
                  extraServiceIds={extraIds}
                  tenantSlug={slug}
                  primaryColor={primaryColor}
                />
              </motion.div>
            )}
            {currentStep === 3 + stepOffset && bookedService && (
              <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <DateTimePicker
                  service={bookedService}
                  selectedEmployee={selectedEmployee}
                  selectedDate={selectedDate}
                  selectedTime={selectedTime}
                  availableSlots={availableSlots}
                  noSlotsMessage={noSlotsMessage}
                  onDateSelect={setSelectedDate}
                  onTimeSelect={(t) => { setSelectedTime(t); BookingEvents.timeSlotSelected(t); }}
                  onLoadSlots={handleLoadSlots}
                  onNext={next}
                  onBack={back}
                  loading={loadingSlots}
                  primaryColor={primaryColor}
                />
              </motion.div>
            )}
            {currentStep === 4 + stepOffset && bookedService && selectedDate && selectedTime && (
              <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                {waitlistToken && (
                  <div
                    style={{ borderRadius: getBorderRadius(buttonStyle) }}
                    className="mb-4 bg-amber-50 border border-amber-200 text-amber-900 text-sm px-4 py-3"
                  >
                    {t.booking.waitlistReservedNotice}
                  </div>
                )}
                <ContactForm
                  service={bookedService}
                  selectedDate={selectedDate}
                  selectedTime={selectedTime}
                  customerInfo={customerInfo}
                  onCustomerInfoChange={setCustomerInfo}
                  privacyAccepted={privacyAccepted}
                  onPrivacyChange={setPrivacyAccepted}
                  selectedEmployee={selectedEmployee}
                  onSubmitAttempt={submitAttempted}
                  submitError={error}
                  onBack={back}
                  onSubmit={handleSubmit}
                  submitting={submitting}
                  primaryColor={primaryColor}
                  tenantAddress={tenantAddress}
                  tenantPrivacyUrl={tenantPrivacyUrl}
                  marketingConsent={marketingConsent}
                  onMarketingConsentChange={remindersOptIn ? setMarketingConsent : undefined}
                  studioName={tenantName}
                  minimumAge={selectedService ? minimumAges[selectedService.id] ?? null : null}
                  ageConfirmed={ageConfirmed}
                  onAgeConfirmedChange={setAgeConfirmed}
                  requiredPolicy={requiredPolicy}
                  policyAccepted={policyAccepted}
                  onPolicyAcceptedChange={setPolicyAccepted}
                />
              </motion.div>
            )}
          </AnimatePresence>
          )}
        </div>

        {pendingHealthService && healthQuestions[pendingHealthService.id] && (
          <HealthQuestionsDialog
            serviceName={pendingHealthService.name}
            questions={healthQuestions[pendingHealthService.id]}
            phone={studioPhone}
            primaryColor={primaryColor}
            onConfirm={(answers) => {
              const service = pendingHealthService;
              setPendingHealthService(null);
              setHealthAnswers(answers);
              setHairLength(null);
              setSelectedService(service);
              BookingEvents.serviceSelected(service.name, service.price);
            }}
            onCancel={() => setPendingHealthService(null)}
          />
        )}

        {pendingLengthService && hairOptions[pendingLengthService.id] && (
          <HairLengthDialog
            serviceName={pendingLengthService.name}
            options={hairOptions[pendingLengthService.id]}
            currency={pendingLengthService.currency}
            primaryColor={primaryColor}
            onSelect={handleHairLengthSelect}
            onCancel={() => setPendingLengthService(null)}
          />
        )}

        {currentStep === 3 + stepOffset &&
          selectedDate &&
          selectedService &&
          selectedEmployee &&
          extraIds.length === 0 &&
          !loadingSlots && (
            <WaitlistPanel
              key={`${selectedDate}-${selectedEmployee.id}`}
              slug={slug}
              service={selectedService}
              employee={selectedEmployee}
              date={selectedDate}
              slots={availableSlots}
              noBookableSlots={!hasBookableSlot}
              primaryColor={primaryColor}
              isDark={isDark}
              borderRadius={getBorderRadius(buttonStyle)}
            />
          )}
      </div>
    </div>
  );
}
