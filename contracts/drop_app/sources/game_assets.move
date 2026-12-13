/// Each approved game gets its own capability; its developer mints that game's items.
module drop_app::game_assets;

use drop_app::admin::AdminCap;
use std::string::String;

public struct GameCap has key, store { id: UID, game_id: vector<u8> }

public struct GameItem has key, store { id: UID, game_id: vector<u8>, name: String }

public fun register_game(_: &AdminCap, game_id: vector<u8>, developer: address, ctx: &mut TxContext) {
    transfer::public_transfer(GameCap { id: object::new(ctx), game_id }, developer);
}

public fun mint_item(cap: &GameCap, name: String, player: address, ctx: &mut TxContext) {
    transfer::public_transfer(GameItem { id: object::new(ctx), game_id: cap.game_id, name }, player);
}

public fun game_id(item: &GameItem): vector<u8> { item.game_id }
