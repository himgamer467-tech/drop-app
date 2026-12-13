/// Verifiable record that a wallet completed a quest. One record per pair.
module drop_app::quests;

use drop_app::admin::AdminCap;
use sui::event;
use sui::table::{Self, Table};

const EAlreadyRecorded: u64 = 0;

public struct Completion has copy, drop, store { quest_id: vector<u8>, player: address }

public struct QuestLog has key { id: UID, done: Table<Completion, bool> }

public struct QuestCompleted has copy, drop { quest_id: vector<u8>, player: address }

public fun create_log(_: &AdminCap, ctx: &mut TxContext) {
    transfer::share_object(QuestLog { id: object::new(ctx), done: table::new(ctx) });
}

public fun record(_: &AdminCap, log: &mut QuestLog, quest_id: vector<u8>, player: address) {
    let key = Completion { quest_id, player };
    assert!(!log.done.contains(key), EAlreadyRecorded);
    log.done.add(key, true);
    event::emit(QuestCompleted { quest_id, player });
}

public fun is_done(log: &QuestLog, quest_id: vector<u8>, player: address): bool {
    log.done.contains(Completion { quest_id, player })
}
