import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Digital Asset Links for the Trusted Web Activity (Android APK).
 * Once the signed APK exists, publish the keystore fingerprint as
 * ANDROID_CERT_SHA256 so Android verifies the domain ↔ app link and
 * hides the browser bar completely.
 */
export async function GET() {
  const packageName = process.env.ANDROID_PACKAGE_NAME || "app.auralis.twa";
  const fingerprint = process.env.ANDROID_CERT_SHA256;

  const body = [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: packageName,
        sha256_cert_fingerprints: [
          fingerprint || "REEMPLAZA_CON_EL_FINGERPRINT_SHA256_DE_TU_KEYSTORE",
        ],
      },
    },
  ];

  return NextResponse.json(body, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": fingerprint ? "public, max-age=3600" : "no-store",
    },
  });
}
