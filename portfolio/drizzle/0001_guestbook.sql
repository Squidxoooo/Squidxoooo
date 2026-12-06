CREATE TABLE guest_lines (
  id text PRIMARY KEY NOT NULL,
  writer text NOT NULL,
  name text NOT NULL,
  message text NOT NULL,
  place text,
  created integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX guest_lines_created ON guest_lines (created);
--> statement-breakpoint
CREATE INDEX guest_lines_writer_created ON guest_lines (writer, created);
