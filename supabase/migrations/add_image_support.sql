-- Run this in Supabase SQL Editor to support images in questions and answers

-- 1. Add image support to questions table
ALTER TABLE questions ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS option_images JSONB DEFAULT '[]'::jsonb;

-- 2. Explanation:
-- image_url: Stores the URL for the main question image.
-- option_images: Stores an array of image URLs corresponding to each option in the multiple-choice list.
