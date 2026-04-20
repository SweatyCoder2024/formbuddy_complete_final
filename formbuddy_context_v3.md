
# FormBuddy V3 – Complete Context Specification
Local-first AI application designed with SaaS-ready architecture.

The system must run locally on any computer but be architected so it can later be deployed as a SaaS platform.

---

# 1. Product Overview

FormBuddy is an AI-powered system that helps users:

• Convert scanned forms into fillable digital forms  
• Detect form fields automatically  
• Automatically fill forms using extracted information  
• Prepare documents for uploads (resize, compress, convert)  
• Ask questions about forms via chatbot  
• Track analytics on form usage  

The system should run locally but maintain production-grade architecture.

---

# 2. Core Modules

1. Dashboard
2. Form Builder (automatic form generation)
3. Automatic Form Filling Engine
4. Document Tools
5. AI Chatbot
6. Analytics Dashboard
7. User Profile Data Extraction

---

# 3. Technology Stack

Backend:
FastAPI (Python)

Frontend:
React or Next.js

Database:
PostgreSQL

ORM:
SQLAlchemy

Migrations:
Alembic

OCR:
EasyOCR or Tesseract

Computer Vision:
OpenCV

Document Layout AI:
LayoutLM / Detectron2 style layout detection

Image Processing:
Pillow + OpenCV

Charts:
Chart.js or Recharts

---

# 4. System Architecture

User
↓
Frontend (React / Next.js)
↓
FastAPI Backend
↓
Service Layer

Services:

• OCR Service
• Layout Detection Service
• Form Builder Service
• Autofill Service
• Document Tools Service
• Chatbot Service
• Analytics Service
• Profile Extraction Service

↓

PostgreSQL Database
↓
Local File Storage

Folders:

uploads/
processed/
generated_forms/

---

# 5. Feature 1 – Dashboard

Main interface.

Sections:

• Upload Form
• My Forms
• Document Tools
• Chatbot Assistant
• Analytics

Capabilities:

• Upload scanned forms
• View generated forms
• Open tools
• View statistics

---

# 6. Feature 2 – Form Builder

Purpose:
Convert scanned forms into fillable digital forms automatically.

Input:

• JPG
• PNG
• PDF

Pipeline:

1 Upload document
2 Image preprocessing
3 OCR text extraction
4 Layout detection
5 Field detection
6 Form schema creation
7 Render interactive form

---

# 7. Field Detection Algorithm

The system should detect form fields using a hybrid approach.

Step 1 – Preprocessing

• convert image to grayscale
• apply thresholding
• remove noise

Step 2 – Layout Detection

Use ML layout detection (LayoutLM-style):

Detect:

• text blocks
• tables
• input regions
• labels

Step 3 – Contour Detection

Using OpenCV:

• detect rectangles
• detect horizontal lines
• detect boxes

Step 4 – Label Association

Using OCR:

Example:

Name: ______

Detect label "Name"
Associate with blank region.

Step 5 – Field Classification

Infer field type:

text
date
number
textarea
signature

---

# 8. Form Schema Generation

Example output:

{
 "fields": [
  {
   "label":"Name",
   "type":"text"
  },
  {
   "label":"Date of Birth",
   "type":"date"
  },
  {
   "label":"Address",
   "type":"textarea"
  }
 ]
}

This schema will be rendered into an interactive form.

---

# 9. Feature 3 – Automatic Form Filling

Forms should auto-fill whenever possible.

Data sources:

• OCR extracted documents
• user profile data
• previously filled forms

Example:

Uploaded Aadhaar:

Name: Atharva Pataskar
DOB: 01-01-2000
Address: Pune

Detected form:

Name
DOB
Address

Autofill result:

Name → Atharva Pataskar
DOB → 01-01-2000
Address → Pune

Users can manually edit fields.

---

# 10. Feature 4 – Document Tools

Tools included:

1 OCR extraction
2 Image resizing
3 Image compression
4 PDF to image conversion

---

OCR Tool

Extract text from images.

API:

POST /tools/ocr

---

Image Resizer

Resize images to target dimensions.

Example:

Passport photo → 200x200 px

API:

POST /tools/resize

---

Image Compression

Reduce file size.

API:

POST /tools/compress

---

PDF to Image

Convert PDF pages to images.

API:

POST /tools/pdf-to-image

---

# 11. Feature 5 – Chatbot

The chatbot answers questions related to forms.

Examples:

"What documents are required for passport application?"

"What should I write in domicile certificate field?"

Chatbot architecture:

User question
↓
LLM or FAQ knowledge base
↓
Answer

API:

POST /chat

---

# 12. Feature 6 – Analytics Dashboard

Provide insights about system usage.

Metrics:

• total forms uploaded
• forms generated
• forms filled
• autofill success rate
• most used form types
• daily usage

Charts:

• bar charts
• line charts
• pie charts

API:

GET /analytics

---

# 13. Database Schema (PostgreSQL)

users

id UUID PRIMARY KEY
email VARCHAR
password_hash VARCHAR
created_at TIMESTAMP

forms

id UUID PRIMARY KEY
title VARCHAR
file_path TEXT
created_at TIMESTAMP

form_fields

id UUID PRIMARY KEY
form_id UUID
field_name VARCHAR
field_type VARCHAR
coordinates JSON

form_responses

id UUID PRIMARY KEY
form_id UUID
response_data JSON
created_at TIMESTAMP

documents

id UUID PRIMARY KEY
file_path TEXT
extracted_data JSON

---

# 14. Backend Folder Structure

formbuddy-backend

app
 main.py

 routers
  forms.py
  tools.py
  chatbot.py
  analytics.py

 services
  ocr_service.py
  layout_detection_service.py
  form_builder_service.py
  autofill_service.py
  chatbot_service.py
  analytics_service.py

 models
  user.py
  form.py
  document.py

 utils
  image_utils.py
  pdf_utils.py

---

# 15. Frontend Pages

/login
/dashboard
/forms
/forms/[id]
/tools
/chat
/analytics

Components:

FormRenderer
UploadForm
ChatWidget
AnalyticsCharts

---

# 16. Required APIs

POST /forms/upload
GET /forms
GET /forms/{id}
POST /forms/{id}/submit

POST /tools/ocr
POST /tools/resize
POST /tools/compress
POST /tools/pdf-to-image

POST /chat

GET /analytics

---

# 17. Installation Requirements

The application must run locally on any PC.

Requirements:

Python 3.11
PostgreSQL

Install dependencies:

pip install -r requirements.txt

Create database:

CREATE DATABASE formbuddy_db;

Run migrations:

alembic upgrade head

Run server:

python main.py

Open:

http://localhost:8000

---

# 18. requirements.txt

fastapi
uvicorn
sqlalchemy
psycopg2-binary
alembic
pydantic
easyocr
opencv-python
pillow
numpy
python-multipart

---

# 19. Future SaaS Migration

To convert to SaaS:

PostgreSQL stays same
Move file storage to cloud
Add authentication server
Deploy backend via Docker
Deploy frontend via cloud hosting

---

END OF CONTEXT
