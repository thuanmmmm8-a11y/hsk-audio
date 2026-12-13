import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { isAdminAccountEmail } from '../config/auth';
import { auth, storage, storageBucketName } from '../lib/firebase';
import { sanitizeAudioStorageFileName } from '../utils/audioUpload';

export interface StorageAvailabilityResult {
  available: boolean;
  bucket: string;
  reason?: 'no_bucket_config' | 'bucket_not_enabled';
  message?: string;
}

export async function checkFirebaseStorageAvailability(): Promise<StorageAvailabilityResult> {
  if (!storage || !storageBucketName) {
    return {
      available: false,
      bucket: '',
      reason: 'no_bucket_config',
      message:
        'Dự án chưa cấu hình Firebase Storage (thiếu storageBucket). Vui lòng bật Firebase Storage trong Firebase Console trước khi tải file lên.',
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(storageBucketName)}/o?maxResults=1`,
      { method: 'GET', signal: controller.signal },
    );
    if (res.status === 404) {
      return {
        available: false,
        bucket: storageBucketName,
        reason: 'bucket_not_enabled',
        message: `Firebase Storage chưa được bật trên dự án (bucket "${storageBucketName}" trả về 404 Not Found). Vui lòng mở Firebase Console → Storage → Get Started để bật kho lưu trữ và cấu hình Storage Rules.`,
      };
    }
    return { available: true, bucket: storageBucketName };
  } catch {
    return { available: true, bucket: storageBucketName };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function uploadExamAudioToStorage(params: {
  examId: string;
  questionId: string;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<string> {
  const { examId, questionId, file, onProgress } = params;

  const user = auth.currentUser;
  if (!user || !user.emailVerified || !isAdminAccountEmail(user.email)) {
    throw new Error('Chỉ tài khoản quản trị đã xác thực mới được phép tải âm thanh đề thi.');
  }

  if (!storage || !storageBucketName) {
    const err = new Error(
      'Firebase Storage chưa được bật trên dự án. Cần bật Firebase Storage trong Firebase Console.',
    ) as Error & { code?: string };
    err.code = 'storage/bucket-not-found';
    throw err;
  }

  const safeExamId = examId.trim().replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120) || 'exam';
  const safeQuestionId = questionId.trim().replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120) || 'q';
  const safeFileName = sanitizeAudioStorageFileName(file.name);
  const objectPath = `hotExams/${safeExamId}/audio/${safeQuestionId}_${safeFileName}`;
  const storageRef = ref(storage, objectPath);

  await new Promise<void>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type || 'audio/mpeg',
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.min(100, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
          onProgress?.(pct);
        }
      },
      (error) => {
        reject(error);
      },
      () => {
        onProgress?.(100);
        resolve();
      },
    );
  });

  return getDownloadURL(storageRef);
}
