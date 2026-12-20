export type AiCheckResult = {
  status: "checked" | "needs_review";
  score: number | null;
  feedback: string;
  engine: "gemini" | "local";
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Resize and compress a captured camera photo so it uploads quickly on mobile networks.
 */
export async function compressHomeworkPhoto(file: File, maxDim = 960, quality = 0.72): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    let { width, height } = img;
    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error("Could not read selected image file."));
      reader.readAsDataURL(file);
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Upgraded on-device check when Gemini Vision API key is not configured:
 * - Checks notebook paper background ratio (light + low-saturation pixels)
 * - Rejects colourful non-paper photos (selfies, scenery, random objects)
 * - Checks dark/blank/blurry photos and ink-stroke density
 */
async function runLocalHomeworkCheck(
  photoDataUrl: string,
  marathi: boolean
): Promise<AiCheckResult> {
  const img = await loadImage(photoDataUrl);
  const sampleW = 240;
  const sampleH = Math.max(120, Math.round((img.height / Math.max(1, img.width)) * sampleW));
  const canvas = document.createElement("canvas");
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, sampleW, sampleH);

  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
  const totalPixels = sampleW * sampleH;
  const gray = new Float32Array(totalPixels);

  let sumLum = 0;
  let paperPixels = 0;
  let highSatPixels = 0;

  for (let i = 0; i < totalPixels; i++) {
    const r = data[i * 4]!;
    const g = data[i * 4 + 1]!;
    const b = data[i * 4 + 2]!;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

    gray[i] = lum;
    sumLum += lum;

    // Notebook/worksheet paper: relatively bright and low colour saturation
    if (lum >= 135 && sat <= 0.28) paperPixels++;
    // Vividly colourful pixels (unlikely on a written homework page)
    if (sat > 0.45 && maxC > 60) highSatPixels++;
  }

  const avgLum = sumLum / totalPixels;
  const paperRatio = paperPixels / totalPixels;
  const satRatio = highSatPixels / totalPixels;

  let strongEdges = 0;
  let totalDiff = 0;
  let count = 0;
  for (let y = 1; y < sampleH - 1; y++) {
    for (let x = 1; x < sampleW - 1; x++) {
      const idx = y * sampleW + x;
      const dx = Math.abs(gray[idx + 1]! - gray[idx - 1]!);
      const dy = Math.abs(gray[idx + sampleW]! - gray[idx - sampleW]!);
      const grad = dx + dy;
      totalDiff += grad;
      if (grad > 38) strongEdges++;
      count++;
    }
  }

  const edgeDensity = strongEdges / Math.max(1, count);
  const avgGrad = totalDiff / Math.max(1, count);

  if (avgLum < 60) {
    return {
      status: "needs_review",
      score: null,
      engine: "local",
      feedback: marathi
        ? "फोटो खूप अंधारा आहे. कृपया चांगल्या प्रकाशात वहीच्या पानाचा स्पष्ट फोटो काढा."
        : "Photo is too dark. Please retake a clear photo of your written notebook in good light.",
    };
  }

  if (satRatio > 0.28 || paperRatio < 0.35) {
    return {
      status: "needs_review",
      score: null,
      engine: "local",
      feedback: marathi
        ? "हा फोटो लिहिलेल्या वहीच्या पानाचा दिसत नाही. कृपया फक्त तुमच्या लिहिलेल्या गृहपाठाचा फोटो अपलोड करा."
        : "This does not look like a written notebook page. Please upload a clear photo of your written homework.",
    };
  }

  if (avgLum > 246 || edgeDensity < 0.025) {
    return {
      status: "needs_review",
      score: null,
      engine: "local",
      feedback: marathi
        ? "वहीचे पान रिकामे किंवा अस्पष्ट दिसत आहे. कृपया पूर्ण लिहिलेला गृहपाठ स्पष्टपणे फोटोत घ्या."
        : "Page looks blank or very faint. Please capture your written homework clearly.",
    };
  }

  if (avgGrad < 14) {
    return {
      status: "needs_review",
      score: null,
      engine: "local",
      feedback: marathi
        ? "फोटो थोडा धूसर आहे. कृपया कॅमेरा स्थिर ठेवून पुन्हा फोटो काढा."
        : "Photo looks blurry. Please hold the camera steady and retake.",
    };
  }

  // On-device pixel heuristics are never graded as "checked" — always require teacher review.
  return {
    status: "needs_review",
    score: null,
    engine: "local",
    feedback: marathi
      ? "फोटो प्राप्त झाला आहे. शिक्षकांच्या तपासणीसाठी पाठवला आहे."
      : "Photo received and queued for teacher review.",
  };
}

/**
 * Checks a student's uploaded homework photo:
 * 1) Uses server-side /__local/ai-check (Gemini Vision) when configured on the dev server,
 * 2) Falls back to on-device check (marked "needs_review" without a score so teachers verify).
 * Note: Gemini API keys are NEVER read from browser VITE_ env vars.
 */
export async function checkHomeworkWithAI({
  photoDataUrl,
  className,
  title,
  details,
  marathi = false,
}: {
  photoDataUrl: string;
  className?: string;
  title: string;
  details?: string | null;
  marathi?: boolean;
}): Promise<AiCheckResult> {
  try {
    const serverRes = await fetch("/__local/ai-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        photoDataUrl,
        className: className ?? "",
        title,
        details: details ?? "",
        marathi,
      }),
    });
    if (serverRes.ok) {
      const data = (await serverRes.json()) as {
        available?: boolean;
        status?: "checked" | "needs_review";
        score?: number;
        feedback?: string;
      };
      if (data.available && data.status) {
        return {
          status: data.status,
          score: data.score ?? null,
          feedback: data.feedback ?? "Checked by Gemini AI.",
          engine: "gemini",
        };
      }
    }
  } catch {
    // Continue to local fallback
  }

  return runLocalHomeworkCheck(photoDataUrl, marathi);
}
