-- CreateIndex
CREATE UNIQUE INDEX "WorldcupMatch_room_id_round_id_match_index_key" ON "WorldcupMatch"("room_id", "round_id", "match_index");
