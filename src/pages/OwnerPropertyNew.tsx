import { useEffect, useState } from "react";
import { ArrowLeft, Check, ImagePlus, Loader2, Plus, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useOwner } from "../components/owner/ownerContext";
import { useAuth } from "../components/auth/authContext";
import {
  PROPERTY_IMAGE_MAX_BYTES,
  PROPERTY_IMAGE_TYPES,
  uploadPropertyImage,
} from "../lib/ownerStorage";

const inputClass =
  "h-[52px] w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface-raised)] px-4 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]";

const labelClass = "block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]";

export default function OwnerPropertyNew() {
  const navigate = useNavigate();
  const { createProperty, updateProperty } = useOwner();
  const { user } = useAuth();

  const [form, setForm] = useState({
    name: "",
    propertyType: "PG" as "Hostel" | "PG" | "Co-living",
    category: "Co-living" as "Boys" | "Girls" | "Co-living",
    address: "",
    locality: "",
    city: "Hyderabad",
    state: "Telangana",
    postalCode: "",
    contactNumber: "",
    about: "",
  });
  const [amenities, setAmenities] = useState<string[]>([]);
  const [amenityInput, setAmenityInput] = useState("");
  const [pendingFiles, setPendingFiles] = useState<{ file: File; previewUrl: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      pendingFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [pendingFiles]);

  const handleSelectPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!PROPERTY_IMAGE_TYPES.includes(file.type)) {
      setSubmitError("Upload a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > PROPERTY_IMAGE_MAX_BYTES) {
      setSubmitError("Each image must be 5 MB or smaller.");
      return;
    }
    setSubmitError(null);
    setPendingFiles((current) => [
      ...current,
      { file, previewUrl: URL.createObjectURL(file) },
    ]);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    setSubmitError(null);
    setSaving(true);

    const result = await createProperty({
      name: form.name,
      propertyType: form.propertyType,
      category: form.category,
      address: form.address,
      locality: form.locality,
      city: form.city,
      state: form.state,
      postalCode: form.postalCode,
      contactNumber: form.contactNumber,
      about: form.about,
      amenities,
    });

    if (!result.ok || !result.property) {
      setSaving(false);
      setSubmitError(result.error ?? "Unable to create property.");
      return;
    }

    if (pendingFiles.length > 0 && user?.id) {
      const uploadedUrls: string[] = [];
      for (const item of pendingFiles) {
        const up = await uploadPropertyImage({
          userId: user.id,
          propertyId: result.property.id,
          file: item.file,
        });
        if (up.ok && up.publicUrl) {
          uploadedUrls.push(up.publicUrl);
        }
      }
      if (uploadedUrls.length > 0) {
        await updateProperty(result.property.id, { gallery: uploadedUrls });
      }
    }

    setSaving(false);
    navigate(`/owner/property/${result.property.id}`);
  };

  return (
    <div className="mx-auto w-full max-w-[820px] px-[clamp(20px,5.46vw,72px)] pb-24 pt-8 lg:pt-10">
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

      <div className="mt-7">
        <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
          New property
        </span>
        <h1 className="mt-5 text-[clamp(28px,3vw,42px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
          Add a property.
        </h1>
        <p className="mt-4 max-w-[560px] text-[16.5px] leading-[1.6] text-[var(--muted)]">
          New properties are submitted for verification first, then published once the
          review is complete.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-12">
        <div className="space-y-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="n-name" className={labelClass}>
                Property name
              </label>
              <input
                id="n-name"
                required
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Fernwood Residency"
                className={`mt-2.5 ${inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="n-type" className={labelClass}>
                Property type
              </label>
              <select
                id="n-type"
                value={form.propertyType}
                onChange={(event) =>
                  setForm({
                    ...form,
                    propertyType: event.target.value as "Hostel" | "PG" | "Co-living",
                  })
                }
                className={`mt-2.5 ${inputClass}`}
              >
                <option value="Hostel">Hostel</option>
                <option value="PG">PG</option>
                <option value="Co-living">Co-living</option>
              </select>
            </div>

            <div>
              <label htmlFor="n-category" className={labelClass}>
                Category
              </label>
              <select
                id="n-category"
                value={form.category}
                onChange={(event) =>
                  setForm({
                    ...form,
                    category: event.target.value as "Boys" | "Girls" | "Co-living",
                  })
                }
                className={`mt-2.5 ${inputClass}`}
              >
                <option value="Boys">Boys</option>
                <option value="Girls">Girls</option>
                <option value="Co-living">Co-living</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="n-contact" className={labelClass}>
                Contact number
              </label>
              <input
                id="n-contact"
                required
                value={form.contactNumber}
                onChange={(event) => setForm({ ...form, contactNumber: event.target.value })}
                placeholder="+91 98450 00000"
                className={`mt-2.5 ${inputClass}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="n-address" className={labelClass}>
                Address
              </label>
              <input
                id="n-address"
                required
                value={form.address}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
                placeholder="Plot 42, Survey 118, Road No. 12"
                className={`mt-2.5 ${inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="n-locality" className={labelClass}>
                Locality
              </label>
              <input
                id="n-locality"
                required
                value={form.locality}
                onChange={(event) => setForm({ ...form, locality: event.target.value })}
                placeholder="Gachibowli"
                className={`mt-2.5 ${inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="n-city" className={labelClass}>
                City
              </label>
              <input
                id="n-city"
                required
                value={form.city}
                onChange={(event) => setForm({ ...form, city: event.target.value })}
                className={`mt-2.5 ${inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="n-state" className={labelClass}>
                State
              </label>
              <input
                id="n-state"
                required
                value={form.state}
                onChange={(event) => setForm({ ...form, state: event.target.value })}
                placeholder="Telangana"
                className={`mt-2.5 ${inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="n-postal" className={labelClass}>
                Postal code
              </label>
              <input
                id="n-postal"
                required
                value={form.postalCode}
                onChange={(event) => setForm({ ...form, postalCode: event.target.value })}
                placeholder="500032"
                className={`mt-2.5 ${inputClass}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="n-about" className={labelClass}>
                Description
              </label>
              <textarea
                id="n-about"
                rows={4}
                value={form.about}
                onChange={(event) => setForm({ ...form, about: event.target.value })}
                placeholder="Tell students what makes this property a good place to live."
                className="mt-2.5 w-full resize-none rounded-[14px] border border-[var(--line)] bg-[var(--surface-raised)] px-4 py-3.5 text-[15px] font-medium leading-[1.6] text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
              />
            </div>
          </div>

          {/* Photographs */}
          <div>
            <span className={labelClass}>Photographs (JPEG, PNG, WebP · max 5 MB)</span>
            <div className="mt-3 flex flex-wrap gap-3">
              {pendingFiles.map((item, index) => (
                <div
                  key={`${item.previewUrl}-${index}`}
                  className="group relative overflow-hidden rounded-[16px] bg-[var(--badge)]"
                >
                  <img
                    src={item.previewUrl}
                    alt={`Photograph ${index + 1}`}
                    className="h-[112px] w-[140px] object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(item.previewUrl);
                      setPendingFiles((current) => current.filter((_, i) => i !== index));
                    }}
                    aria-label={`Remove photograph ${index + 1}`}
                    className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-[var(--surface-raised)]/90 text-[var(--muted-2)] opacity-0 transition-opacity duration-200 hover:text-[var(--danger)] group-hover:opacity-100"
                  >
                    <X size={14} strokeWidth={2.2} />
                  </button>
                </div>
              ))}

              <label className="flex h-[112px] w-[140px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-[var(--line-strong)] text-[var(--muted-2)] transition-colors hover:border-[var(--forest-deep)] hover:text-[var(--forest-deep)]">
                <ImagePlus size={20} strokeWidth={1.8} />
                <span className="text-[12px] font-semibold">Add photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => {
                    handleSelectPhoto(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>

          {/* Amenities */}
          <div>
            <span className={labelClass}>Amenities</span>
            <div className="mt-3 flex flex-wrap gap-2">
              {amenities.map((amenity) => (
                <span
                  key={amenity}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--line-strong)] px-3.5 py-2 text-[13.5px] font-medium text-[var(--muted)]"
                >
                  {amenity}
                  <button
                    type="button"
                    onClick={() => setAmenities(amenities.filter((item) => item !== amenity))}
                    aria-label={`Remove ${amenity}`}
                    className="text-[var(--muted-2)] transition-colors hover:text-[var(--danger)]"
                  >
                    <X size={14} strokeWidth={2.2} />
                  </button>
                </span>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-2.5">
              <input
                value={amenityInput}
                onChange={(event) => setAmenityInput(event.target.value)}
                placeholder="Add an amenity"
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => {
                  if (!amenityInput.trim()) return;
                  setAmenities([...amenities, amenityInput.trim()]);
                  setAmenityInput("");
                }}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--line-strong)] text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                aria-label="Add amenity"
              >
                <Plus size={18} strokeWidth={2.2} />
              </button>
            </div>
          </div>
        </div>

        {submitError && (
          <p role="alert" className="mt-6 text-[13.5px] font-medium text-[var(--danger)]">
            {submitError}
          </p>
        )}

        <div className="mt-12 flex flex-wrap items-center gap-5 border-t border-[var(--line)] pt-8">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-[54px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[16px] font-semibold text-[var(--btn-fg)] shadow-[0_16px_30px_-18px_rgba(18,38,28,0.9)] transition duration-300 hover:scale-[1.03] active:scale-[0.98] disabled:opacity-70"
          >
            {saving ? (
              <Loader2 size={17} strokeWidth={2.3} className="animate-spin" />
            ) : (
              <Check size={17} strokeWidth={2.3} />
            )}
            {saving ? "Saving…" : "Save & continue"}
          </button>
          <Link
            to="/owner/properties"
            className="text-[15px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
