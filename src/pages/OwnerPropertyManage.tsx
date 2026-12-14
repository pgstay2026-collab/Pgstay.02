import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import BedBoard from "../components/owner/BedBoard";
import StatusPill from "../components/owner/StatusPill";
import PropertyVerificationStep, {
  type UploadedVerificationDoc,
} from "../components/owner/PropertyVerificationStep";
import { useOwner } from "../components/owner/ownerContext";
import { useAuth } from "../components/auth/authContext";
import {
  extractPropertyMediaPath,
  removePropertyImageObject,
  uploadPropertyImage,
} from "../lib/ownerStorage";
import type { OwnerProperty, Room } from "../lib/ownerData";

const inputClass =
  "h-[54px] w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface-raised)] px-4 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]";

const lineInputClass =
  "h-[44px] w-full rounded-[10px] border border-transparent bg-transparent px-3 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] hover:border-[var(--line)] focus:border-[var(--forest-deep)] focus:bg-[var(--surface-raised)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]";

const labelClass = "block text-[12.5px] font-semibold tracking-[0.02em] text-[var(--muted-2)]";

const sectionTitleClass =
  "text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]";

const CATEGORIES = ["Boys", "Girls", "Co-living"] as const;

type PropertyCategory = (typeof CATEGORIES)[number];

export default function OwnerPropertyManage() {
  const { id } = useParams();
  const { properties, propertiesLoading } = useOwner();
  const property = properties.find((item) => item.id === id);

  if (propertiesLoading) {
    return (
      <div className="mx-auto w-full max-w-[720px] px-[clamp(20px,5.46vw,72px)] py-28 text-center text-[15px] text-[var(--muted)]">
        Loading property…
      </div>
    );
  }

  if (!property) {
    return (
      <div className="mx-auto w-full max-w-[720px] px-[clamp(20px,5.46vw,72px)] py-28 text-center">
        <h1 className="text-[clamp(26px,3vw,40px)] font-extrabold tracking-[-0.035em] text-[var(--ink)]">
          Property not found.
        </h1>
        <p className="mt-4 text-[16px] text-[var(--muted)]">
          It may have been removed from your workspace.
        </p>
        <Link
          to="/owner/properties"
          className="mt-8 inline-flex h-[52px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[16px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
        >
          Back to my properties
        </Link>
      </div>
    );
  }

  return <OwnerPropertyManageContent key={property.id} property={property} />;
}

function OwnerPropertyManageContent({ property }: { property: OwnerProperty }) {
  const {
    updateProperty,
    addRoom,
    updateRoom,
    removeRoom,
    addBed,
    removeBed,
    setBedStatus,
    submitPropertyVerification,
  } = useOwner();
  const { user } = useAuth();

  const saveTimerRef = useRef<number | null>(null);

  const [tab, setTab] = useState<"information" | "rooms" | "verification">("information");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [docName, setDocName] = useState("Ownership proof");
  const [uploadedDoc, setUploadedDoc] = useState<UploadedVerificationDoc | null>(null);
  const [verificationNotes, setVerificationNotes] = useState("");
  const [submittingVerif, setSubmittingVerif] = useState(false);
  const [verifError, setVerifError] = useState<string | null>(null);
  const [verifSuccess, setVerifSuccess] = useState<string | null>(null);

  const [draft, setDraft] = useState(() => ({
    name: property.name,
    propertyType: (property.propertyType ?? "PG") as "Hostel" | "PG" | "Co-living",
    category: property.category as PropertyCategory,
    about: property.about,
    address: property.address,
    locality: property.locality,
    city: property.city,
    state: property.state ?? "",
    postalCode: property.postalCode ?? "",
    contactNumber: property.contactNumber,
    amenities: property.amenities,
    houseRules: property.houseRules,
    gallery: property.gallery,
  }));

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const [amenityInput, setAmenityInput] = useState("");
  const [ruleInput, setRuleInput] = useState("");
  const [editingRoom, setEditingRoom] = useState<string | null>(null);
  const [roomDraft, setRoomDraft] = useState({
    name: "",
    floor: "Ground",
    rent: 0,
    securityDeposit: 0,
    note: "",
  });
  const [addingRoom, setAddingRoom] = useState(false);
  const [newRoom, setNewRoom] = useState({
    name: "",
    floor: "Ground",
    type: "Shared",
    capacity: 2,
    rent: 0,
    securityDeposit: 0,
    note: "",
  });
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    const result = await updateProperty(property.id, {
      name: draft.name,
      propertyType: draft.propertyType,
      category: draft.category,
      about: draft.about,
      address: draft.address,
      locality: draft.locality,
      city: draft.city,
      state: draft.state,
      postalCode: draft.postalCode,
      contactNumber: draft.contactNumber,
      amenities: draft.amenities,
      houseRules: draft.houseRules,
    });
    setSaving(false);

    if (!result.ok) {
      setSaveError(result.error ?? "Unable to save changes.");
      return;
    }

    setSaved(true);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSaved(false), 2400);
  };

  const handlePhotoUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || uploadingPhoto || !user?.id) return;

    setMediaError(null);
    setUploadingPhoto(true);
    const uploaded = await uploadPropertyImage({
      userId: user.id,
      propertyId: property.id,
      file,
    });

    if (!uploaded.ok || !uploaded.publicUrl) {
      setUploadingPhoto(false);
      setMediaError(uploaded.error ?? "Unable to upload image.");
      return;
    }

    const nextGallery = [...draft.gallery, uploaded.publicUrl];
    const result = await updateProperty(property.id, { gallery: nextGallery });
    setUploadingPhoto(false);

    if (!result.ok) {
      const storagePath = extractPropertyMediaPath(uploaded.publicUrl, user.id, property.id);
      if (storagePath) await removePropertyImageObject(storagePath);
      setMediaError(result.error ?? "Unable to save image to property.");
      return;
    }

    setDraft((current) => ({ ...current, gallery: nextGallery }));
  };

  const handleRemovePhoto = async (indexToRemove: number) => {
    if (!user?.id) return;
    const removedUrl = draft.gallery[indexToRemove];
    const nextGallery = draft.gallery.filter((_, i) => i !== indexToRemove);
    setMediaError(null);

    const result = await updateProperty(property.id, { gallery: nextGallery });
    if (!result.ok) {
      setMediaError(result.error ?? "Unable to remove image.");
      return;
    }

    setDraft((current) => ({ ...current, gallery: nextGallery }));
    if (removedUrl) {
      const storagePath = extractPropertyMediaPath(removedUrl, user.id, property.id);
      if (storagePath) {
        await removePropertyImageObject(storagePath);
      }
    }
  };

  const startEditingRoom = (room: Room) => {
    setRoomError(null);
    setEditingRoom(room.id);
    setRoomDraft({
      name: room.name,
      floor: room.floor ?? "Ground",
      rent: room.rent,
      securityDeposit: room.securityDeposit ?? 0,
      note: room.note,
    });
  };

  const commitRoom = async (roomId: string) => {
    if (roomBusy) return;
    setRoomError(null);
    setRoomBusy(true);
    const res = await updateRoom(property.id, roomId, {
      name: roomDraft.name,
      floor: roomDraft.floor,
      rent: roomDraft.rent,
      securityDeposit: roomDraft.securityDeposit,
      note: roomDraft.note,
    });
    setRoomBusy(false);
    if (!res.ok) {
      setRoomError(res.error ?? "Unable to update room.");
      return;
    }
    setEditingRoom(null);
  };

  const submitNewRoom = async () => {
    if (roomBusy) return;
    if (!newRoom.name.trim()) {
      setRoomError("Enter a room number or name.");
      return;
    }
    setRoomError(null);
    setRoomBusy(true);
    const res = await addRoom(property.id, {
      id: "",
      name: newRoom.name.trim(),
      floor: newRoom.floor.trim() || "Ground",
      type: newRoom.type as Room["type"],
      capacity: newRoom.capacity,
      rent: newRoom.rent,
      securityDeposit: newRoom.securityDeposit,
      note: newRoom.note.trim(),
      beds: [],
    });
    setRoomBusy(false);
    if (!res.ok) {
      setRoomError(res.error ?? "Unable to add room.");
      return;
    }
    setNewRoom({
      name: "",
      floor: "Ground",
      type: "Shared",
      capacity: 2,
      rent: 0,
      securityDeposit: 0,
      note: "",
    });
    setAddingRoom(false);
  };

  const handleAddBed = async (room: Room) => {
    if (roomBusy) return;
    const existing = new Set(room.beds.map((b) => b.label.toUpperCase()));
    let nextLabel = "";
    for (let i = 0; i < 26; i += 1) {
      const candidate = String.fromCharCode(65 + i);
      if (!existing.has(candidate)) {
        nextLabel = candidate;
        break;
      }
    }
    if (!nextLabel) nextLabel = `B${room.beds.length + 1}`;
    setRoomError(null);
    setRoomBusy(true);
    const res = await addBed(property.id, room.id, nextLabel);
    setRoomBusy(false);
    if (!res.ok) setRoomError(res.error ?? "Unable to add bed.");
  };

  const handleRemoveBed = async (roomId: string, bedId: string) => {
    if (roomBusy) return;
    setRoomError(null);
    setRoomBusy(true);
    const res = await removeBed(property.id, roomId, bedId);
    setRoomBusy(false);
    if (!res.ok) setRoomError(res.error ?? "Unable to remove bed.");
  };

  const handleBedStatus = async (
    roomId: string,
    bedId: string,
    status: Parameters<typeof setBedStatus>[3]
  ) => {
    if (roomBusy) return;
    setRoomError(null);
    setRoomBusy(true);
    const res = await setBedStatus(property.id, roomId, bedId, status);
    setRoomBusy(false);
    if (!res.ok) setRoomError(res.error ?? "Unable to update bed status.");
  };

  const handleRemoveRoom = async (roomId: string) => {
    if (roomBusy) return;
    setRoomError(null);
    setRoomBusy(true);
    const res = await removeRoom(property.id, roomId);
    setRoomBusy(false);
    if (!res.ok) setRoomError(res.error ?? "Unable to delete room.");
  };

  const primaryImage = draft.gallery[0];
  const thumbnails = draft.gallery.slice(1);

  return (
    <div className="mx-auto w-full max-w-[1240px] px-[clamp(20px,5.46vw,72px)] pb-28 pt-8 lg:pt-10">
      <Link
        to="/owner/properties"
        className="group inline-flex items-center gap-2 text-[14.5px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
      >
        <ArrowLeft
          size={16}
          strokeWidth={2}
          className="transition-transform duration-300 group-hover:-translate-x-1"
        />
        My properties
      </Link>

      {/* Property header */}
      <header className="mt-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[clamp(28px,3.2vw,46px)] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--ink)]">
            {property.name}
          </h1>
          <StatusPill kind="verification" value={property.verification} />
          <StatusPill kind="publication" value={property.publication} />
          {property.rawPublicationStatus === "Draft" && (
            <span className="rounded-full bg-[var(--line)] px-3 py-1 text-[12px] font-semibold text-[var(--muted-2)]">
              Draft
            </span>
          )}
        </div>

        <p className="mt-4 flex flex-wrap items-center gap-2 text-[15px] text-[var(--muted-2)]">
          <MapPin size={16} strokeWidth={1.9} className="text-[var(--forest-deep)]" />
          {property.address}, {property.city}
          <span className="text-[var(--line-strong)]">&middot;</span>
          {property.category}
        </p>
      </header>

      {/* Sticky navigation + save action */}
      <div className="sticky top-[68px] z-20 -mx-[clamp(20px,5.46vw,72px)] mt-8 border-y border-[var(--line)] bg-[var(--surface)]/94 px-[clamp(20px,5.46vw,72px)] backdrop-blur-md lg:top-[74px]">
        <div className="flex min-h-[68px] flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2 sm:py-0">
          <nav className="flex items-center gap-6 sm:gap-8" aria-label="Property sections">
            {(
              [
                { id: "information", label: "Information" },
                { id: "rooms", label: "Rooms & beds" },
                { id: "verification", label: "Verification" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative h-full whitespace-nowrap py-1 text-[15px] transition-colors duration-200 ${
                  tab === item.id
                    ? "font-semibold text-[var(--ink)]"
                    : "font-medium text-[var(--muted-2)] hover:text-[var(--ink)]"
                }`}
              >
                {item.label}
                <span
                  className={`absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-[var(--forest-deep)] transition-all duration-300 ${
                    tab === item.id ? "opacity-100" : "opacity-0"
                  }`}
                />
              </button>
            ))}
          </nav>

          {tab === "information" && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex h-[44px] shrink-0 items-center gap-2 rounded-full bg-[var(--btn-bg)] px-5 text-[14px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03] active:scale-[0.98] disabled:opacity-70"
            >
              {saving ? (
                <Loader2 size={15} strokeWidth={2.4} className="animate-spin" />
              ) : saved ? (
                <Check size={15} strokeWidth={2.6} />
              ) : null}
              {saving ? "Saving…" : saved ? "Changes saved" : "Save changes"}
            </button>
          )}
        </div>

        {saveError && (
          <p role="alert" className="mt-4 text-[13.5px] font-medium text-[var(--danger)]">
            {saveError}
          </p>
        )}
      </div>

      {tab === "information" ? (
        <div className="mt-14 space-y-16">
          {/* Property identity */}
          <section>
            <h2 className={sectionTitleClass}>Property identity</h2>

            <div className="mt-7 grid gap-7 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <label htmlFor="p-name" className={labelClass}>
                  Property name
                </label>
                <input
                  id="p-name"
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  className={`mt-2.5 ${inputClass}`}
                />
              </div>

              <div>
                <label htmlFor="p-category" className={labelClass}>
                  Property category
                </label>
                <select
                  id="p-category"
                  value={draft.category}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      category: event.target.value as PropertyCategory,
                    })
                  }
                  className={`mt-2.5 ${inputClass}`}
                >
                  {CATEGORIES.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-7">
              <label htmlFor="p-about" className={labelClass}>
                Description
              </label>
              <textarea
                id="p-about"
                rows={5}
                value={draft.about}
                onChange={(event) => setDraft({ ...draft, about: event.target.value })}
                placeholder="Tell students what makes this property a good place to live."
                className="mt-2.5 w-full resize-none rounded-[16px] border border-[var(--line)] bg-[var(--surface-raised)] px-4 py-4 text-[15px] font-medium leading-[1.65] text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
              />
            </div>
          </section>

          {/* Location & contact */}
          <section className="border-t border-[var(--line)] pt-14">
            <h2 className={sectionTitleClass}>Location &amp; contact</h2>

            <div className="mt-7 grid gap-7 lg:grid-cols-2">
              <div className="lg:col-span-2">
                <label htmlFor="p-address" className={labelClass}>
                  Complete address
                </label>
                <input
                  id="p-address"
                  value={draft.address}
                  onChange={(event) => setDraft({ ...draft, address: event.target.value })}
                  className={`mt-2.5 ${inputClass}`}
                />
              </div>

              <div>
                <label htmlFor="p-locality" className={labelClass}>
                  Locality
                </label>
                <input
                  id="p-locality"
                  value={draft.locality}
                  onChange={(event) => setDraft({ ...draft, locality: event.target.value })}
                  className={`mt-2.5 ${inputClass}`}
                />
              </div>

              <div>
                <label htmlFor="p-city" className={labelClass}>
                  City
                </label>
                <input
                  id="p-city"
                  value={draft.city}
                  onChange={(event) => setDraft({ ...draft, city: event.target.value })}
                  className={`mt-2.5 ${inputClass}`}
                />
              </div>

              <div>
                <label htmlFor="p-state" className={labelClass}>
                  State
                </label>
                <input
                  id="p-state"
                  value={draft.state}
                  onChange={(event) => setDraft({ ...draft, state: event.target.value })}
                  className={`mt-2.5 ${inputClass}`}
                />
              </div>

              <div>
                <label htmlFor="p-postal" className={labelClass}>
                  Postal code
                </label>
                <input
                  id="p-postal"
                  value={draft.postalCode}
                  onChange={(event) => setDraft({ ...draft, postalCode: event.target.value })}
                  className={`mt-2.5 ${inputClass}`}
                />
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="p-contact" className={labelClass}>
                  Contact number
                </label>
                <input
                  id="p-contact"
                  value={draft.contactNumber}
                  onChange={(event) => setDraft({ ...draft, contactNumber: event.target.value })}
                  className={`mt-2.5 ${inputClass}`}
                />
              </div>
            </div>
          </section>

          {/* Photography */}
          <section className="border-t border-[var(--line)] pt-14">
            <h2 className={sectionTitleClass}>Photography</h2>

            <div className="mt-7 grid gap-4 sm:grid-cols-[1.45fr_1fr]">
              {/* Primary image */}
              <div className="group relative overflow-hidden rounded-[22px] bg-[var(--badge)]">
                {primaryImage ? (
                  <img
                    src={primaryImage}
                    alt={`${draft.name} — primary photograph`}
                    className="aspect-[16/11] w-full object-cover"
                  />
                ) : (
                  <div className="grid aspect-[16/11] w-full place-items-center text-[var(--muted-2)]">
                    No photograph uploaded
                  </div>
                )}

                {primaryImage && (
                  <button
                    type="button"
                    onClick={() => void handleRemovePhoto(0)}
                    aria-label="Remove primary photograph"
                    className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-[var(--surface-raised)]/90 text-[var(--muted-2)] opacity-0 backdrop-blur-[2px] transition-opacity duration-200 hover:text-[var(--danger)] group-hover:opacity-100"
                  >
                    <Trash2 size={15} strokeWidth={1.9} />
                  </button>
                )}

                <span className="absolute bottom-4 left-4 rounded-full bg-[rgba(13,23,18,0.55)] px-3 py-1.5 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#f2f1ea]">
                  Cover
                </span>
              </div>

              {/* Supporting images */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-2">
                {thumbnails.map((image, index) => (
                  <div
                    key={`${image}-${index}`}
                    className="group relative overflow-hidden rounded-[16px] bg-[var(--badge)]"
                  >
                    <img
                      src={image}
                      alt={`${draft.name} — photograph ${index + 2}`}
                      loading="lazy"
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => void handleRemovePhoto(index + 1)}
                      aria-label={`Remove photograph ${index + 2}`}
                      className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-[var(--surface-raised)]/90 text-[var(--muted-2)] opacity-0 backdrop-blur-[2px] transition-opacity duration-200 hover:text-[var(--danger)] group-hover:opacity-100"
                    >
                      <X size={14} strokeWidth={2.2} />
                    </button>
                  </div>
                ))}

                <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-[var(--line-strong)] text-[var(--muted-2)] transition-colors duration-200 hover:border-[var(--forest-deep)] hover:text-[var(--forest-deep)]">
                  {uploadingPhoto ? (
                    <Loader2 size={20} strokeWidth={1.8} className="animate-spin" />
                  ) : (
                    <ImagePlus size={20} strokeWidth={1.8} />
                  )}
                  <span className="text-[12px] font-semibold">
                    {uploadingPhoto ? "Uploading…" : "Add photo"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingPhoto}
                    className="sr-only"
                    onChange={(event) => {
                      void handlePhotoUpload(event.target.files);
                      event.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
            {mediaError && (
              <p role="alert" className="mt-4 text-[13.5px] font-medium text-[var(--danger)]">
                {mediaError}
              </p>
            )}
          </section>

          {/* Amenities */}
          <section className="border-t border-[var(--line)] pt-14">
            <h2 className={sectionTitleClass}>Amenities</h2>

            <div className="mt-6 flex flex-wrap gap-2.5">
              {draft.amenities.map((amenity) => (
                <span
                  key={amenity}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--line-strong)] px-4 py-2 text-[13.5px] font-medium text-[var(--muted)]"
                >
                  {amenity}
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        amenities: draft.amenities.filter((item) => item !== amenity),
                      })
                    }
                    aria-label={`Remove ${amenity}`}
                    className="text-[var(--muted-2)] transition-colors hover:text-[var(--danger)]"
                  >
                    <X size={14} strokeWidth={2.2} />
                  </button>
                </span>
              ))}
            </div>

            <div className="mt-6 flex max-w-[420px] items-center gap-3">
              <input
                value={amenityInput}
                onChange={(event) => setAmenityInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    if (!amenityInput.trim()) return;
                    setDraft({ ...draft, amenities: [...draft.amenities, amenityInput.trim()] });
                    setAmenityInput("");
                  }
                }}
                placeholder="Add an amenity"
                aria-label="Add an amenity"
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => {
                  if (!amenityInput.trim()) return;
                  setDraft({ ...draft, amenities: [...draft.amenities, amenityInput.trim()] });
                  setAmenityInput("");
                }}
                className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full border border-[var(--line-strong)] text-[var(--forest-deep)] transition-colors duration-200 hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                aria-label="Add amenity"
              >
                <Plus size={18} strokeWidth={2.2} />
              </button>
            </div>
          </section>

          {/* House rules */}
          <section className="border-t border-[var(--line)] pt-14">
            <h2 className={sectionTitleClass}>House rules</h2>

            <ul className="mt-6">
              {draft.houseRules.map((rule, index) => (
                <li key={`${rule}-${index}`} className="flex items-center gap-2">
                  <input
                    value={rule}
                    onChange={(event) => {
                      const next = [...draft.houseRules];
                      next[index] = event.target.value;
                      setDraft({ ...draft, houseRules: next });
                    }}
                    aria-label={`House rule ${index + 1}`}
                    className={lineInputClass}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        houseRules: draft.houseRules.filter((_, i) => i !== index),
                      })
                    }
                    aria-label={`Remove house rule ${index + 1}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[var(--muted-2)] transition-colors hover:bg-[var(--badge)] hover:text-[var(--danger)]"
                  >
                    <X size={16} strokeWidth={2.1} />
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex max-w-[520px] items-center gap-3">
              <input
                value={ruleInput}
                onChange={(event) => setRuleInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    if (!ruleInput.trim()) return;
                    setDraft({ ...draft, houseRules: [...draft.houseRules, ruleInput.trim()] });
                    setRuleInput("");
                  }
                }}
                placeholder="Add a house rule"
                aria-label="Add a house rule"
                className={lineInputClass}
              />
              <button
                type="button"
                onClick={() => {
                  if (!ruleInput.trim()) return;
                  setDraft({ ...draft, houseRules: [...draft.houseRules, ruleInput.trim()] });
                  setRuleInput("");
                }}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--line-strong)] text-[var(--forest-deep)] transition-colors duration-200 hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                aria-label="Add house rule"
              >
                <Plus size={17} strokeWidth={2.2} />
              </button>
            </div>
          </section>
        </div>
      ) : (
        /* Rooms & beds */
        <div className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className={sectionTitleClass}>Rooms &amp; beds</h2>
              <p className="mt-3 max-w-[520px] text-[15.5px] leading-[1.6] text-[var(--muted)]">
                Set the sharing capacity and pricing for each room, then update individual
                bed availability.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setAddingRoom((value) => !value)}
              className="inline-flex h-[48px] items-center gap-2.5 rounded-full border border-[var(--line-strong)] px-6 text-[15px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
            >
              <Plus size={17} strokeWidth={2.2} />
              Add room
            </button>
          </div>

          {roomError && (
            <p role="alert" className="mt-6 text-[13.5px] font-medium text-[var(--danger)]">
              {roomError}
            </p>
          )}

          {addingRoom && (
            <div className="mt-8 rounded-[22px] border border-[var(--line)] bg-[var(--surface-raised)] p-6">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label htmlFor="r-name" className={labelClass}>
                    Room number
                  </label>
                  <input
                    id="r-name"
                    value={newRoom.name}
                    onChange={(event) => setNewRoom({ ...newRoom, name: event.target.value })}
                    placeholder="C-101"
                    className={`mt-2 ${inputClass}`}
                  />
                </div>
                <div>
                  <label htmlFor="r-floor" className={labelClass}>
                    Floor
                  </label>
                  <input
                    id="r-floor"
                    value={newRoom.floor}
                    onChange={(event) => setNewRoom({ ...newRoom, floor: event.target.value })}
                    placeholder="1st Floor"
                    className={`mt-2 ${inputClass}`}
                  />
                </div>
                <div>
                  <label htmlFor="r-type" className={labelClass}>
                    Type
                  </label>
                  <select
                    id="r-type"
                    value={newRoom.type}
                    onChange={(event) =>
                      setNewRoom({ ...newRoom, type: event.target.value as Room["type"] })
                    }
                    className={`mt-2 ${inputClass}`}
                  >
                    <option value="Shared">Shared</option>
                    <option value="Private">Private</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="r-capacity" className={labelClass}>
                    Initial beds
                  </label>
                  <input
                    id="r-capacity"
                    type="number"
                    min={1}
                    max={12}
                    value={newRoom.capacity}
                    onChange={(event) =>
                      setNewRoom({
                        ...newRoom,
                        capacity: Math.min(12, Math.max(1, Number(event.target.value))),
                      })
                    }
                    className={`mt-2 ${inputClass}`}
                  />
                </div>
                <div>
                  <label htmlFor="r-rent" className={labelClass}>
                    Monthly rent (₹)
                  </label>
                  <input
                    id="r-rent"
                    type="number"
                    min={0}
                    value={newRoom.rent || ""}
                    onChange={(event) => setNewRoom({ ...newRoom, rent: Number(event.target.value) })}
                    placeholder="7400"
                    className={`mt-2 ${inputClass}`}
                  />
                </div>
                <div>
                  <label htmlFor="r-deposit" className={labelClass}>
                    Security deposit (₹)
                  </label>
                  <input
                    id="r-deposit"
                    type="number"
                    min={0}
                    value={newRoom.securityDeposit || ""}
                    onChange={(event) =>
                      setNewRoom({ ...newRoom, securityDeposit: Number(event.target.value) })
                    }
                    placeholder="10000"
                    className={`mt-2 ${inputClass}`}
                  />
                </div>
              </div>

              <div className="mt-5 flex items-center gap-5">
                <button
                  type="button"
                  disabled={roomBusy}
                  onClick={() => void submitNewRoom()}
                  className="inline-flex h-[48px] items-center rounded-full bg-[var(--btn-bg)] px-6 text-[14.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03] disabled:opacity-70"
                >
                  {roomBusy ? "Adding…" : "Add room"}
                </button>
                <button
                  type="button"
                  onClick={() => setAddingRoom(false)}
                  className="text-[14.5px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {property.rooms.length === 0 ? (
            <div className="mt-10 rounded-[24px] border border-dashed border-[var(--line-strong)] px-8 py-14 text-center">
              <p className="text-[17px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                No rooms added yet.
              </p>
              <p className="mx-auto mt-2.5 max-w-[420px] text-[14.5px] leading-[1.6] text-[var(--muted)]">
                Add your first room with its floor, monthly rent, and initial beds to start managing occupancy.
              </p>
            </div>
          ) : (
            <div className="mt-10 space-y-6">
              {property.rooms.map((room) => {
                const available = room.beds.filter((bed) => bed.status === "Available").length;

                return (
                  <div
                    key={room.id}
                    className="rounded-[24px] border border-[var(--line)] bg-[var(--surface-raised)] p-6 lg:p-8"
                  >
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0">
                        {editingRoom === room.id ? (
                          <div className="flex flex-wrap items-center gap-3">
                            <input
                              value={roomDraft.name}
                              onChange={(event) =>
                                setRoomDraft({ ...roomDraft, name: event.target.value })
                              }
                              placeholder="Room"
                              aria-label="Room number"
                              className={`h-[46px] w-[130px] ${inputClass}`}
                            />
                            <input
                              value={roomDraft.floor}
                              onChange={(event) =>
                                setRoomDraft({ ...roomDraft, floor: event.target.value })
                              }
                              placeholder="Floor"
                              aria-label="Floor"
                              className={`h-[46px] w-[130px] ${inputClass}`}
                            />
                            <input
                              type="number"
                              value={roomDraft.rent || ""}
                              onChange={(event) =>
                                setRoomDraft({ ...roomDraft, rent: Number(event.target.value) })
                              }
                              placeholder="Monthly rent"
                              aria-label="Monthly rent"
                              className={`h-[46px] w-[130px] ${inputClass}`}
                            />
                            <input
                              type="number"
                              value={roomDraft.securityDeposit || ""}
                              onChange={(event) =>
                                setRoomDraft({
                                  ...roomDraft,
                                  securityDeposit: Number(event.target.value),
                                })
                              }
                              placeholder="Deposit"
                              aria-label="Security deposit"
                              className={`h-[46px] w-[130px] ${inputClass}`}
                            />
                            <input
                              value={roomDraft.note}
                              onChange={(event) =>
                                setRoomDraft({ ...roomDraft, note: event.target.value })
                              }
                              placeholder="Room note"
                              aria-label="Room note"
                              className={`h-[46px] w-[200px] ${inputClass}`}
                            />
                            <button
                              type="button"
                              disabled={roomBusy}
                              onClick={() => void commitRoom(room.id)}
                              className="inline-flex h-[46px] items-center gap-1.5 rounded-full bg-[var(--btn-bg)] px-5 text-[14px] font-semibold text-[var(--btn-fg)] disabled:opacity-70"
                            >
                              <Check size={15} strokeWidth={2.4} />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRoom(null)}
                              className="text-[14px] font-medium text-[var(--muted-2)] hover:text-[var(--ink)]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
                              <h3 className="text-[19px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                                {room.name}
                              </h3>
                              {room.floor && (
                                <span className="rounded-full border border-[var(--line-strong)] px-3 py-1 text-[12px] font-semibold text-[var(--muted)]">
                                  {room.floor}
                                </span>
                              )}
                              <span className="rounded-full bg-[var(--badge)] px-3 py-1 text-[12px] font-semibold text-[var(--badge-text)]">
                                {room.type}
                              </span>
                            </div>
                            <p className="mt-2.5 text-[14.5px] text-[var(--muted-2)]">
                              {room.beds.length}-bed &middot; ₹{room.rent.toLocaleString("en-IN")}/mo
                              {room.securityDeposit
                                ? ` · Deposit ₹${room.securityDeposit.toLocaleString("en-IN")}`
                                : ""}
                              {room.note ? ` · ${room.note}` : ""}
                            </p>
                          </>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-[13.5px] font-semibold text-[var(--muted-2)]">
                          {available}/{room.beds.length} available
                        </span>
                        <button
                          type="button"
                          onClick={() => startEditingRoom(room)}
                          aria-label={`Edit ${room.name}`}
                          className="grid h-10 w-10 place-items-center rounded-full border border-[var(--line-strong)] text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                        >
                          <Pencil size={16} strokeWidth={1.9} />
                        </button>
                        <button
                          type="button"
                          disabled={roomBusy}
                          onClick={() => void handleRemoveRoom(room.id)}
                          aria-label={`Remove ${room.name}`}
                          className="grid h-10 w-10 place-items-center rounded-full border border-[var(--line-strong)] text-[var(--muted-2)] transition-colors hover:border-[var(--danger)] hover:bg-[var(--badge)]/50 disabled:opacity-50"
                        >
                          <Trash2 size={16} strokeWidth={1.9} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-6 border-t border-[var(--line)] pt-6">
                      <BedBoard
                        beds={room.beds}
                        onStatusChange={(bedId, status) =>
                          void handleBedStatus(room.id, bedId, status)
                        }
                        onAddBed={() => void handleAddBed(room)}
                        onRemoveBed={(bedId) => void handleRemoveBed(room.id, bedId)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "verification" && (
        <div className="mt-10 max-w-[780px] space-y-10">
          <section className="rounded-[22px] border border-[var(--line)] bg-[var(--surface-raised)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                  Verification &amp; publication status
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <StatusPill kind="verification" value={property.verification} />
                  <StatusPill kind="publication" value={property.publication} />
                  {property.rawPublicationStatus &&
                    property.rawPublicationStatus !== property.publication && (
                      <span className="rounded-full bg-[var(--line)] px-3 py-1 text-[12px] font-semibold text-[var(--muted-2)]">
                        {property.rawPublicationStatus}
                      </span>
                    )}
                </div>
              </div>
            </div>

            <p className="mt-4 text-[14px] leading-[1.6] text-[var(--muted)]">
              {property.verification === "Verified"
                ? "Your property is verified. Publishing and student visibility are managed by PGStay Platform Admin."
                : property.verification === "Pending Review"
                  ? "Your submission is currently in the PGStay Admin review queue. You cannot publish it directly while review is in progress."
                  : property.verification === "Additional Information Required"
                    ? "Platform Admin requested additional details. Update your property details or documentation below and resubmit."
                    : property.verification === "Rejected"
                      ? "This verification submission was rejected. Review the reason below, update your details or documents, and resubmit."
                      : "This property is currently a Draft. Complete your property details and rooms, then submit for Admin verification."}
            </p>

            {property.verification === "Rejected" && property.rejectionReason && (
              <div
                role="alert"
                className="mt-4 rounded-[14px] border border-[var(--danger)]/30 bg-[var(--surface)] p-4 text-[13.5px] text-[var(--danger)]"
              >
                <span className="font-bold">Rejection reason: </span>
                {property.rejectionReason}
              </div>
            )}

            {property.verification === "Additional Information Required" &&
              property.reviewerNotes && (
                <div className="mt-4 rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] p-4 text-[13.5px] text-[var(--ink)]">
                  <span className="font-bold">Admin request: </span>
                  {property.reviewerNotes}
                </div>
              )}
          </section>

          {(property.verification === "Unverified" ||
            property.verification === "Additional Information Required" ||
            property.verification === "Rejected") && (
            <section className="space-y-6">
              <PropertyVerificationStep
                documentName={docName}
                onDocumentNameChange={setDocName}
                uploadedDoc={uploadedDoc}
                onUploadedDocChange={setUploadedDoc}
              />

              <div>
                <label htmlFor="verif-notes" className={labelClass}>
                  Notes for reviewer (optional)
                </label>
                <textarea
                  id="verif-notes"
                  rows={3}
                  value={verificationNotes}
                  onChange={(e) => setVerificationNotes(e.target.value)}
                  placeholder="Share any context or updates you made for the verification team."
                  className={`${inputClass} mt-2 h-auto py-3`}
                />
              </div>

              {verifError && (
                <p role="alert" className="text-[13.5px] font-medium text-[var(--danger)]">
                  {verifError}
                </p>
              )}

              {verifSuccess && (
                <p className="text-[13.5px] font-medium text-[var(--forest-deep)]">
                  {verifSuccess}
                </p>
              )}

              <button
                type="button"
                disabled={submittingVerif}
                onClick={async () => {
                  if (submittingVerif) return;
                  setVerifError(null);
                  setVerifSuccess(null);
                  setSubmittingVerif(true);
                  const res = await submitPropertyVerification(property.id, {
                    documentName: docName,
                    uploadedDoc,
                    notes: verificationNotes,
                  });
                  setSubmittingVerif(false);
                  if (!res.ok) {
                    setVerifError(res.error ?? "Unable to submit property for verification.");
                    return;
                  }
                  setVerificationNotes("");
                  setVerifSuccess("Property submitted for Admin verification.");
                }}
                className="inline-flex h-[52px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15.5px] font-semibold text-[var(--btn-fg)] shadow-[0_14px_26px_-16px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.02] disabled:opacity-70"
              >
                {submittingVerif ? (
                  <Loader2 size={16} strokeWidth={2.2} className="animate-spin" />
                ) : (
                  <Check size={16} strokeWidth={2.4} />
                )}
                {submittingVerif
                  ? "Submitting…"
                  : property.verification === "Unverified"
                    ? "Submit for verification"
                    : "Resubmit for verification"}
              </button>
            </section>
          )}

          {property.verificationHistory && property.verificationHistory.length > 0 && (
            <section className="border-t border-[var(--line)] pt-8">
              <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                Verification history
              </h2>
              <ol className="mt-5">
                {property.verificationHistory.map((entry) => (
                  <li
                    key={entry.id}
                    className="relative border-l border-[var(--line)] pb-6 pl-6 last:pb-0"
                  >
                    <span
                      className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full bg-[var(--forest-deep)]"
                      aria-hidden="true"
                    />
                    <p className="text-[12px] text-[var(--muted-2)]">{entry.date}</p>
                    <p className="mt-1 text-[14.5px] font-bold text-[var(--ink)]">{entry.event}</p>
                    <p className="mt-1 text-[13.5px] leading-[1.55] text-[var(--muted)]">
                      {entry.note}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
