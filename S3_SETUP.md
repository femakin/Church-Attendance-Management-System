# S3 Storage for Images

Since Supabase storage has limited capacity, the app now uses AWS S3 for storing member images.

## Setup

1. Add these environment variables to `.env.local`:

```env
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_BUCKET_NAME=your-bucket-name
```

2. Create an S3 bucket with:
   - **Block public access**: Off (so images can be viewed publicly)
   - **Bucket policy** (allow read access):
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "PublicReadGetObject",
         "Effect": "Allow",
         "Principal": "*",
         "Action": "s3:GetObject",
         "Resource": "arn:aws:s3:::YOUR-BUCKET-NAME/*"
       }
     ]
   }
   ```

3. Run `npm install` to install AWS SDK packages

4. Restart the dev server