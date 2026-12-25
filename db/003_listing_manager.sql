-- Listings can be hidden or marked sold without deleting them; photos keep a chosen order.
alter type listing_status add value if not exists 'hidden';
alter type listing_status add value if not exists 'sold';
alter table files add column sort int not null default 1;
create index on files (listing_id, kind, sort);
