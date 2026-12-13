import { supabase } from "./supabase";

export const PROPERTY_MEDIA_BUCKET = "property-media";
export const VERIFICATION_DOCS_BUCKET = "verification-documents";

export const PROPERTY_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PROPERTY_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export const VERIFICATION_DOC_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export const VERIFICATION_DOC_MAX_BYTES = 10 * 1024 * 1024; // 10 MB

function sanitizeFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "file";
}

export async function uploadPropertyImage(params: {
  userId: string;
  propertyId: string;
  file: File;
}): Promise<{ ok: boolean; publicUrl?: string; error?: string }> {
  const { userId, propertyId, file } = params;
  if (!PROPERTY_IMAGE_TYPES.includes(file.type)) {
    return { ok: false, error: "Upload a JPEG, PNG, or WebP image." };
  }
  if (file.size > PROPERTY_IMAGE_MAX_BYTES) {
    return { ok: false, error: "Image must be 5 MB or smaller." };
  }

  const path = `${userId}/${propertyId}/${Date.now()}-${sanitizeFilename(file.name)}`;
  const { error } = await supabase.storage
    .from(PROPERTY_MEDIA_BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type });

  if (error) {
    return { ok: false, error: error.message || "Unable to upload property image." };
  }

  const { data } = supabase.storage.from(PROPERTY_MEDIA_BUCKET).getPublicUrl(path);
  return { ok: true, publicUrl: data.publicUrl };
}

export function extractPropertyMediaPath(
  publicUrl: string,
  userId: string,
  propertyId: string
): string | null {
  const marker = `/storage/v1/object/public/${PROPERTY_MEDIA_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  const path = decodeURIComponent(publicUrl.slice(idx + marker.length));
  if (!path.startsWith(`${userId}/${propertyId}/`)) return null;
  return path;
}

export async function removePropertyImageObject(
  storagePath: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.storage.from(PROPERTY_MEDIA_BUCKET).remove([storagePath]);
  if (error) {
    return { ok: false, error: error.message || "Unable to remove image from storage." };
  }
  return { ok: true };
}

export async function uploadVerificationDocument(params: {
  userId: string;
  file: File;
}): Promise<{ ok: boolean; storagePath?: string; error?: string }> {
  const { userId, file } = params;
  if (!VERIFICATION_DOC_TYPES.includes(file.type)) {
    return { ok: false, error: "Upload a PDF, JPG, or PNG file." };
  }
  if (file.size > VERIFICATION_DOC_MAX_BYTES) {
    return { ok: false, error: "Document must be 10 MB or smaller." };
  }

  const path = `${userId}/${Date.now()}-${sanitizeFilename(file.name)}`;
  const { error } = await supabase.storage
    .from(VERIFICATION_DOCS_BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type });

  if (error) {
    return { ok: false, error: error.message || "Unable to upload verification document." };
  }

  return { ok: true, storagePath: path };
}

export async function createVerificationDocSignedUrl(
  storagePath: string,
  expiresInSeconds = 300
): Promise<{ ok: boolean; signedUrl?: string; error?: string }> {
  const { data, error } = await supabase.storage
    .from(VERIFICATION_DOCS_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return { ok: false, error: error?.message || "Unable to generate secure preview URL." };
  }

  return { ok: true, signedUrl: data.signedUrl };
}

export async function removeVerificationDocument(
  storagePath: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.storage
    .from(VERIFICATION_DOCS_BUCKET)
    .remove([storagePath]);
  if (error) {
    return { ok: false, error: error.message || "Unable to delete document." };
  }
  return { ok: true };
}
