/// Soulbound badges: `key` without `store`, so holders cannot transfer them.
module drop_app::achievements;

use drop_app::admin::AdminCap;
use std::string::String;
use sui::event;
use sui::table::{Self, Table};

const EAlreadyIssued: u64 = 0;

public struct Key has copy, drop, store { kind: String, player: address }

public struct Registry has key { id: UID, issued: Table<Key, bool> }

public struct Achievement has key { id: UID, kind: String }

public struct AchievementIssued has copy, drop { kind: String, player: address }

public fun create_registry(_: &AdminCap, ctx: &mut TxContext) {
    transfer::share_object(Registry { id: object::new(ctx), issued: table::new(ctx) });
}

public fun issue(_: &AdminCap, registry: &mut Registry, kind: String, player: address, ctx: &mut TxContext) {
    let key = Key { kind, player };
    assert!(!registry.issued.contains(key), EAlreadyIssued);
    registry.issued.add(key, true);
    event::emit(AchievementIssued { kind, player });
    transfer::transfer(Achievement { id: object::new(ctx), kind }, player);
}
