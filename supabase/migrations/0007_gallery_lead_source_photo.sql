-- Which guest photo page the visitor came from when they entered their email.
alter table gallery_leads
  add column if not exists source_photo_number integer;
