import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { Calendar, MapPin, ChevronRight, Upload, Trash2, ImagePlus } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout.jsx";
import { eventService } from "../../services/event.service.js";
import {
  formatEventDateTime,
  formatPriceFromPaise,
  toDatetimeLocalInput,
  getImageUrl,
} from "../../utils/format.js";
import { COUNTRIES, getStatesForCountry, getCitiesForState } from "../../data/locations.js";
import Button from "../../components/ui/Button.jsx";
import SearchableCombobox from "../../components/ui/SearchableCombobox.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_EVENT_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_GALLERY_IMAGES = 10;

const EVENT_CATEGORIES = [
  "Music",
  "Comedy",
  "Workshops",
  "Tech",
  "Theatre",
  "Sports",
  "Arts & Culture",
  "Food",
  "Concerts",
  "Festivals",
  "Nightlife",
  "Conferences",
  "Hackathons",
  "Stand-up",
  "Cinema & Film",
  "Fitness & Wellness",
  "Gaming & Esports",
  "Photography",
  "Literature & Books",
  "Networking",
  "Startup & Business",
  "Charity & Community",
  "Kids & Family",
  "Dance & Performing Arts",
];

export default function EventFormPage() {
  const { eventId } = useParams();
  const isEdit = Boolean(eventId);
  const navigate = useNavigate();
  const bannerInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [error, setError] = useState("");
  const [imageMsg, setImageMsg] = useState("");
  const [eventStatus, setEventStatus] = useState("draft");
  const [galleryImages, setGalleryImages] = useState([]);
  const [pendingBannerFile, setPendingBannerFile] = useState(null);
  const [pendingBannerPreview, setPendingBannerPreview] = useState("");
  const [pendingGalleryFiles, setPendingGalleryFiles] = useState([]);
  const [createdDraftId, setCreatedDraftId] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "Music",
    bannerImage: "",
    venue: "",
    address: "",
    country: "India",
    state: "",
    city: "",
    registrationStart: "",
    registrationEnd: "",
    startDate: "",
    endDate: "",
    ticketPriceRupees: "500",
    totalCapacity: "100",
  });

  useEffect(() => {
    if (!pendingBannerFile) {
      setPendingBannerPreview("");
      return;
    }
    const objectUrl = URL.createObjectURL(pendingBannerFile);
    setPendingBannerPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [pendingBannerFile]);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    eventService
      .getAdminEvents()
      .then((res) => {
        if (!active) return;
        const ev = (res.data || []).find((item) => item._id === eventId);
        if (!ev) {
          setError("Event not found in your admin events.");
          return;
        }
        setEventStatus(ev.status || "draft");
        setGalleryImages(Array.isArray(ev.images) ? ev.images : []);
        setForm({
          title: ev.title || "",
          description: ev.description || "",
          category: ev.category || "Music",
          bannerImage: getImageUrl(ev.bannerImage),
          venue: ev.location?.venue || "",
          address: ev.location?.address || "",
          country: ev.location?.country || "India",
          state: ev.location?.state || "",
          city: ev.location?.city || "",
          registrationStart: toDatetimeLocalInput(ev.registrationStart),
          registrationEnd: toDatetimeLocalInput(ev.registrationEnd),
          startDate: toDatetimeLocalInput(ev.startDate),
          endDate: toDatetimeLocalInput(ev.endDate),
          ticketPriceRupees: String((ev.ticketPrice || 0) / 100),
          totalCapacity: String(ev.totalCapacity || 1),
        });
      })
      .catch((err) => active && setError(err.message || "Unable to load event."))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [eventId, isEdit]);

  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleCountryChange = (newCountry) => {
    setForm((prev) => ({
      ...prev,
      country: newCountry,
      state: newCountry.toLowerCase() !== prev.country.toLowerCase() ? "" : prev.state,
      city: newCountry.toLowerCase() !== prev.country.toLowerCase() ? "" : prev.city,
    }));
  };

  const handleStateChange = (newState) => {
    setForm((prev) => ({
      ...prev,
      state: newState,
      city: newState.toLowerCase() !== prev.state.toLowerCase() ? "" : prev.city,
    }));
  };

  const stateOptions = getStatesForCountry(form.country);
  const cityOptions = getCitiesForState(form.country, form.state);
  const previewPricePaise = Math.max(0, Math.round(Number(form.ticketPriceRupees || 0) * 100));
  const imagesLocked = ["cancelled", "completed"].includes(eventStatus);
  const activeEventId = eventId || createdDraftId;
  const previewBannerUrl = pendingBannerPreview || form.bannerImage;

  const validateImageFile = (file) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return "Only JPEG, PNG, and WebP images are allowed.";
    }
    if (file.size > MAX_EVENT_IMAGE_BYTES) {
      return "Each event image must be 5 MB or smaller.";
    }
    return "";
  };

  const handleBannerFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError("");
    setImageMsg("");
    const validationErr = validateImageFile(file);
    if (validationErr) return setError(validationErr);

    if (!activeEventId) {
      setPendingBannerFile(file);
      return;
    }

    setImageBusy(true);
    try {
      const res = await eventService.uploadBanner(activeEventId, file);
      setForm((prev) => ({ ...prev, bannerImage: getImageUrl(res.data?.bannerImage) }));
      setPendingBannerFile(null);
      setImageMsg("Event banner uploaded successfully.");
    } catch (err) {
      setError(err.errors?.[0]?.message || err.message || "Failed to upload event banner.");
    } finally {
      setImageBusy(false);
    }
  };

  const handleRemoveBanner = async () => {
    setError("");
    setImageMsg("");
    if (pendingBannerFile) {
      setPendingBannerFile(null);
      return;
    }
    if (!activeEventId) {
      setForm((prev) => ({ ...prev, bannerImage: "" }));
      return;
    }
    setImageBusy(true);
    try {
      await eventService.deleteBanner(activeEventId);
      setForm((prev) => ({ ...prev, bannerImage: "" }));
      setImageMsg("Event banner removed.");
    } catch (err) {
      setError(err.errors?.[0]?.message || err.message || "Failed to remove event banner.");
    } finally {
      setImageBusy(false);
    }
  };

  const handleGalleryFilesChange = async (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    if (selected.length === 0) return;

    setError("");
    setImageMsg("");
    for (const file of selected) {
      const validationErr = validateImageFile(file);
      if (validationErr) return setError(validationErr);
    }

    const currentTotal = galleryImages.length + pendingGalleryFiles.length;
    if (currentTotal + selected.length > MAX_GALLERY_IMAGES) {
      return setError(`Maximum ${MAX_GALLERY_IMAGES} gallery images allowed per event.`);
    }

    if (!activeEventId) {
      setPendingGalleryFiles((prev) => [...prev, ...selected]);
      return;
    }

    setImageBusy(true);
    try {
      const res = await eventService.uploadGalleryImages(activeEventId, selected);
      setGalleryImages(Array.isArray(res.data?.images) ? res.data.images : []);
      setImageMsg("Gallery images uploaded successfully.");
    } catch (err) {
      setError(err.errors?.[0]?.message || err.message || "Failed to upload gallery images.");
    } finally {
      setImageBusy(false);
    }
  };

  const handleDeleteGalleryImage = async (imageId) => {
    if (!activeEventId || !imageId) return;
    setError("");
    setImageMsg("");
    setImageBusy(true);
    try {
      const res = await eventService.deleteGalleryImage(activeEventId, imageId);
      setGalleryImages(Array.isArray(res.data?.images) ? res.data.images : []);
      setImageMsg("Gallery image removed.");
    } catch (err) {
      setError(err.errors?.[0]?.message || err.message || "Failed to remove gallery image.");
    } finally {
      setImageBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const ticketPricePaise = Math.round(Number(form.ticketPriceRupees) * 100);
    const totalCapacity = parseInt(form.totalCapacity, 10);

    if (!Number.isInteger(ticketPricePaise) || ticketPricePaise < 0) {
      return setError("Enter a valid ticket price in INR.");
    }
    if (!Number.isInteger(totalCapacity) || totalCapacity < 1) {
      return setError("Total capacity must be at least 1.");
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      bannerImage: form.bannerImage.trim(),
      location: {
        venue: form.venue.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country.trim() || "India",
      },
      registrationStart: new Date(form.registrationStart).toISOString(),
      registrationEnd: new Date(form.registrationEnd).toISOString(),
      startDate: new Date(form.startDate).toISOString(),
      endDate: new Date(form.endDate).toISOString(),
      ticketPrice: ticketPricePaise,
      totalCapacity,
    };

    if (!isEdit && !payload.bannerImage) {
      delete payload.bannerImage;
    }

    setSubmitting(true);
    try {
      let targetEventId = activeEventId;
      if (targetEventId) {
        await eventService.updateEvent(targetEventId, payload);
      } else {
        const createdRes = await eventService.createEvent(payload);
        targetEventId = createdRes.data?._id;
        if (targetEventId) setCreatedDraftId(targetEventId);
      }

      if (targetEventId && pendingBannerFile) {
        const bannerRes = await eventService.uploadBanner(targetEventId, pendingBannerFile);
        setForm((prev) => ({ ...prev, bannerImage: getImageUrl(bannerRes.data?.bannerImage) }));
        setPendingBannerFile(null);
      }

      if (targetEventId && pendingGalleryFiles.length > 0) {
        const galleryRes = await eventService.uploadGalleryImages(targetEventId, pendingGalleryFiles);
        setGalleryImages(Array.isArray(galleryRes.data?.images) ? galleryRes.data.images : []);
        setPendingGalleryFiles([]);
      }

      navigate("/admin/events");
    } catch (err) {
      setError(err.errors?.[0]?.message || err.message || "Failed to save event.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout
      title={isEdit ? "Edit Event" : "Create Event"}
      subtitle={isEdit ? "Update event details (dates, venue, pricing)" : "New events start in draft status until published"}
      actions={
        <Link to="/admin/events">
          <Button variant="outline" size="sm">Cancel</Button>
        </Link>
      }
    >
      {loading ? (
        <PageSkeleton />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          {/* Form Column */}
          <form onSubmit={handleSubmit} className="xl:col-span-8 admin-panel rounded-[24px] p-6 sm:p-8 space-y-8">
            {error && (
              <div className="p-3.5 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-sm text-[#D70015]">
                {error}
              </div>
            )}
            {imageMsg && (
              <div className="p-3.5 rounded-[12px] bg-[#00802B]/10 border border-[#00802B]/20 text-sm text-[#00802B]">
                {imageMsg}
              </div>
            )}

            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#1D1D1F] border-b border-black/8 pb-2">Basic details</h2>
              <div>
                <label htmlFor="ev-title" className="block text-xs font-medium text-[#1D1D1F] mb-1">Title <span className="text-[#D70015]" aria-hidden="true">*</span></label>
                <input id="ev-title" required value={form.title} onChange={setField("title")} placeholder="e.g. Sunburn Arena Night" className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SearchableCombobox
                  id="ev-cat"
                  label="Category"
                  required
                  value={form.category}
                  options={EVENT_CATEGORIES}
                  placeholder="Type or select a category"
                  onChange={(val) => setForm((prev) => ({ ...prev, category: val }))}
                />
                <div>
                  <label htmlFor="ev-banner" className="block text-xs font-medium text-[#1D1D1F] mb-1">Banner image URL (optional)</label>
                  <input id="ev-banner" type="url" value={form.bannerImage} onChange={setField("bannerImage")} placeholder="https://..." className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
                </div>
              </div>

              <div className="rounded-[16px] border border-black/10 bg-[#F5F5F7]/60 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#1D1D1F]">Event Photos</p>
                    <p className="text-[11px] text-[#6E6E73]">
                      JPEG, PNG, or WebP · Max 5 MB per image · Up to {MAX_GALLERY_IMAGES} gallery photos
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={bannerInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleBannerFileChange}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={imagesLocked || imageBusy}
                      loading={imageBusy}
                      onClick={() => bannerInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {previewBannerUrl ? "Replace banner" : "Upload banner"}
                    </Button>
                    {previewBannerUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={imagesLocked || imageBusy}
                        onClick={handleRemoveBanner}
                        className="text-[#D70015] hover:bg-[#D70015]/8"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove banner
                      </Button>
                    )}

                    <input
                      ref={galleryInputRef}
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleGalleryFilesChange}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={imagesLocked || imageBusy || galleryImages.length + pendingGalleryFiles.length >= MAX_GALLERY_IMAGES}
                      onClick={() => galleryInputRef.current?.click()}
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      Add gallery ({galleryImages.length + pendingGalleryFiles.length}/{MAX_GALLERY_IMAGES})
                    </Button>
                  </div>
                </div>

                {imagesLocked && (
                  <p className="text-[11px] text-[#D70015]">
                    Images cannot be modified while event status is {eventStatus}.
                  </p>
                )}

                {(galleryImages.length > 0 || pendingGalleryFiles.length > 0) && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {galleryImages.map((img) => {
                      const src = getImageUrl(img);
                      return (
                        <div key={img._id || src} className="relative group aspect-[16/10] rounded-[12px] overflow-hidden border border-black/10 bg-white">
                          <img src={src} alt="Gallery" className="h-full w-full object-cover" />
                          {!imagesLocked && img._id && (
                            <button
                              type="button"
                              aria-label="Delete gallery image"
                              disabled={imageBusy}
                              onClick={() => handleDeleteGalleryImage(img._id)}
                              className="absolute top-1.5 right-1.5 h-7 w-7 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {pendingGalleryFiles.map((file, idx) => (
                      <div key={`${file.name}-${idx}`} className="relative aspect-[16/10] rounded-[12px] overflow-hidden border border-[#0071E3]/40 bg-white px-2 flex items-center justify-between text-[11px] text-[#1D1D1F]">
                        <span className="truncate pr-2">{file.name}</span>
                        <button
                          type="button"
                          aria-label="Remove queued image"
                          onClick={() =>
                            setPendingGalleryFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[#D70015] shrink-0 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="ev-desc" className="block text-xs font-medium text-[#1D1D1F] mb-1">Description <span className="text-[#D70015]" aria-hidden="true">*</span></label>
                <textarea id="ev-desc" required rows={4} value={form.description} onChange={setField("description")} placeholder="Describe the experience, lineup, and entry instructions..." className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#1D1D1F] border-b border-black/8 pb-2">Location</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ev-venue" className="block text-xs font-medium text-[#1D1D1F] mb-1">Venue <span className="text-[#D70015]" aria-hidden="true">*</span></label>
                  <input id="ev-venue" required value={form.venue} onChange={setField("venue")} placeholder="e.g. Phoenix Marketcity Courtyard" className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
                </div>
                <div>
                  <label htmlFor="ev-addr" className="block text-xs font-medium text-[#1D1D1F] mb-1">Address <span className="text-[#D70015]" aria-hidden="true">*</span></label>
                  <input id="ev-addr" required value={form.address} onChange={setField("address")} placeholder="Street, landmark, pincode" className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <SearchableCombobox
                  id="ev-country"
                  label="Country"
                  required
                  value={form.country}
                  options={COUNTRIES}
                  placeholder="Select country"
                  onChange={handleCountryChange}
                />
                <SearchableCombobox
                  id="ev-state"
                  label="State"
                  required
                  value={form.state}
                  options={stateOptions}
                  placeholder={form.country ? `Select state in ${form.country}` : "Select state"}
                  onChange={handleStateChange}
                />
                <SearchableCombobox
                  id="ev-city"
                  label="City"
                  required
                  value={form.city}
                  options={cityOptions}
                  placeholder={form.state ? `Select city in ${form.state}` : "Select or type city"}
                  onChange={(val) => setForm((prev) => ({ ...prev, city: val }))}
                />
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#1D1D1F] border-b border-black/8 pb-2">Schedule &amp; Registration window</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ev-rs" className="block text-xs font-medium text-[#1D1D1F] mb-1">Registration start <span className="text-[#D70015]" aria-hidden="true">*</span></label>
                  <input id="ev-rs" type="datetime-local" required value={form.registrationStart} onChange={setField("registrationStart")} className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
                </div>
                <div>
                  <label htmlFor="ev-re" className="block text-xs font-medium text-[#1D1D1F] mb-1">Registration end <span className="text-[#D70015]" aria-hidden="true">*</span></label>
                  <input id="ev-re" type="datetime-local" required value={form.registrationEnd} onChange={setField("registrationEnd")} className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
                </div>
                <div>
                  <label htmlFor="ev-sd" className="block text-xs font-medium text-[#1D1D1F] mb-1">Event start <span className="text-[#D70015]" aria-hidden="true">*</span></label>
                  <input id="ev-sd" type="datetime-local" required value={form.startDate} onChange={setField("startDate")} className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
                </div>
                <div>
                  <label htmlFor="ev-ed" className="block text-xs font-medium text-[#1D1D1F] mb-1">Event end <span className="text-[#D70015]" aria-hidden="true">*</span></label>
                  <input id="ev-ed" type="datetime-local" required value={form.endDate} onChange={setField("endDate")} className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[#1D1D1F] border-b border-black/8 pb-2">Tickets &amp; Capacity</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ev-price" className="block text-xs font-medium text-[#1D1D1F] mb-1">Ticket price (₹ INR) <span className="text-[#D70015]" aria-hidden="true">*</span></label>
                  <input id="ev-price" type="number" min="0" step="1" required value={form.ticketPriceRupees} onChange={setField("ticketPriceRupees")} className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
                  <p className="text-[11px] text-[#6E6E73] mt-1">
                    Enter 0 for a free event.
                  </p>
                </div>
                <div>
                  <label htmlFor="ev-cap" className="block text-xs font-medium text-[#1D1D1F] mb-1">Total capacity <span className="text-[#D70015]" aria-hidden="true">*</span></label>
                  <input id="ev-cap" type="number" min="1" step="1" required value={form.totalCapacity} onChange={setField("totalCapacity")} className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]" />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="submit" loading={submitting} size="lg">
                {isEdit ? "Save changes" : "Create draft event"}
              </Button>
            </div>
          </form>

          {/* Live Pass Card Preview */}
          <aside className="xl:col-span-4 xl:sticky xl:top-24 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6E6E73] px-1">
              Live Card Preview
            </p>
            <div className="admin-panel rounded-[24px] overflow-hidden">
              <div className="px-4 pt-4">
                <div className="aspect-[16/10] rounded-[16px] bg-[#F5F5F7] border border-black/10 overflow-hidden flex items-center justify-center">
                  {previewBannerUrl ? (
                    <img src={previewBannerUrl} alt="Preview" decoding="async" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center text-[#86868B] px-4">
                      <Calendar className="h-7 w-7 mx-auto mb-1.5 text-[#1D1D1F]/35" />
                      <span className="text-[11px] font-semibold uppercase tracking-wider">
                        {form.category || "Category"}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-6 pt-5 pb-6 space-y-2">
                <p className="text-[12px] font-semibold text-[#0071E3]">
                  {form.category || "Category"}
                </p>
                <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-[#1D1D1F] leading-snug line-clamp-2">
                  {form.title || "Your Event Title"}
                </h3>
                <div className="space-y-1 pt-1 text-xs text-[#6E6E73]">
                  <p className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-[#86868B]" />
                    {form.startDate ? formatEventDateTime(form.startDate) : "Select start date & time"}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[#86868B]" />
                    {[form.venue, form.city].filter(Boolean).join(", ") || "Venue, City"}
                  </p>
                </div>
                <div className="pt-4 flex items-center justify-between">
                  <div>
                    <span className="text-sm font-semibold text-[#1D1D1F]">
                      {formatPriceFromPaise(previewPricePaise)}
                    </span>
                    <span className="text-xs text-[#6E6E73] ml-1">onwards</span>
                  </div>
                  <span className="h-8 w-8 rounded-full bg-[#F5F5F7] text-[#1D1D1F] flex items-center justify-center">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#86868B] px-1">
              Capacity: {form.totalCapacity || 0} tickets · Starts in Draft mode
            </p>
          </aside>
        </div>
      )}
    </AdminLayout>
  );
}
