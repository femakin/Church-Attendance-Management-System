'use server'

import { uploadToS3 } from '@/lib/s3'

export async function uploadImage(formData: FormData) {
  const file = formData.get('file') as File
  
  if (!file) {
    return { error: 'No file provided' }
  }

  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    return { error: 'Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed.' }
  }

  const maxSize = 5 * 1024 * 1024 // 5MB
  if (file.size > maxSize) {
    return { error: 'File too large. Maximum size is 5MB.' }
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const imageUrl = await uploadToS3(buffer, file.name, file.type)
    return { url: imageUrl }
  } catch (error) {
    console.error('S3 upload error:', error)
    return { error: 'Failed to upload image' }
  }
}