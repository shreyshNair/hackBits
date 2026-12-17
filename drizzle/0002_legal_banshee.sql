DROP INDEX "hackathons_team_url_uq";--> statement-breakpoint
CREATE INDEX "hackathons_team_url_idx" ON "hackathons" USING btree ("team_id","normalized_url");