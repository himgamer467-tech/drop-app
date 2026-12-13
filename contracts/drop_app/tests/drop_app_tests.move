#[test_only]
module drop_app::drop_app_tests;

use drop_app::achievements::{Self, Achievement, Registry};
use drop_app::admin::{Self, AdminCap};
use drop_app::collectibles::{Self, Collectible};
use drop_app::game_assets::{Self, GameCap, GameItem};
use drop_app::quests::{Self, QuestLog};
use drop_app::rewards::{Self, RewardBoard, RewardReceipt};
use sui::test_scenario::{Self as ts, Scenario};

const ADMIN: address = @0xA;
const PLAYER: address = @0xB;
const OTHER: address = @0xC;

fun setup(): Scenario {
    let mut s = ts::begin(ADMIN);
    admin::init_for_testing(s.ctx());
    s.next_tx(ADMIN);
    s
}

fun board_with_allocation(s: &mut Scenario) {
    let cap = s.take_from_sender<AdminCap>();
    rewards::create_board(&cap, s.ctx());
    s.next_tx(ADMIN);
    let mut board = s.take_shared<RewardBoard>();
    rewards::allocate(&cap, &mut board, b"r1", PLAYER, 10);
    ts::return_shared(board);
    s.return_to_sender(cap);
}

fun claim_as(s: &mut Scenario, who: address) {
    s.next_tx(who);
    let mut board = s.take_shared<RewardBoard>();
    rewards::claim(&mut board, b"r1", s.ctx());
    ts::return_shared(board);
}

#[test]
fun recipient_claims_once() {
    let mut s = setup();
    board_with_allocation(&mut s);
    claim_as(&mut s, PLAYER);
    s.next_tx(PLAYER);
    let receipt = s.take_from_sender<RewardReceipt>();
    s.return_to_sender(receipt);
    s.end();
}

#[test, expected_failure]
fun second_claim_fails() {
    let mut s = setup();
    board_with_allocation(&mut s);
    claim_as(&mut s, PLAYER);
    claim_as(&mut s, PLAYER);
    s.end();
}

#[test, expected_failure]
fun stranger_cannot_claim() {
    let mut s = setup();
    board_with_allocation(&mut s);
    claim_as(&mut s, OTHER);
    s.end();
}

#[test, expected_failure]
fun quest_cannot_be_recorded_twice() {
    let mut s = setup();
    let cap = s.take_from_sender<AdminCap>();
    quests::create_log(&cap, s.ctx());
    s.next_tx(ADMIN);
    let mut log = s.take_shared<QuestLog>();
    quests::record(&cap, &mut log, b"q", PLAYER);
    assert!(quests::is_done(&log, b"q", PLAYER));
    quests::record(&cap, &mut log, b"q", PLAYER);
    ts::return_shared(log);
    s.return_to_sender(cap);
    s.end();
}

#[test]
fun achievement_reaches_player() {
    let mut s = setup();
    let cap = s.take_from_sender<AdminCap>();
    achievements::create_registry(&cap, s.ctx());
    s.next_tx(ADMIN);
    let mut r = s.take_shared<Registry>();
    achievements::issue(&cap, &mut r, b"first_gm".to_string(), PLAYER, s.ctx());
    ts::return_shared(r);
    s.return_to_sender(cap);
    s.next_tx(PLAYER);
    let a = s.take_from_sender<Achievement>();
    s.return_to_sender(a);
    s.end();
}

#[test]
fun souvenir_is_unofficial_and_game_items_keep_their_game() {
    let mut s = setup();
    let cap = s.take_from_sender<AdminCap>();
    game_assets::register_game(&cap, b"g1", PLAYER, s.ctx());
    s.return_to_sender(cap);
    s.next_tx(PLAYER);
    collectibles::mint_souvenir(b"n".to_string(), b"https://x/y.png".to_string(), s.ctx());
    let game_cap = s.take_from_sender<GameCap>();
    game_assets::mint_item(&game_cap, b"sword".to_string(), PLAYER, s.ctx());
    s.return_to_sender(game_cap);
    s.next_tx(PLAYER);
    let c = s.take_from_sender<Collectible>();
    assert!(!collectibles::is_official(&c));
    let item = s.take_from_sender<GameItem>();
    assert!(game_assets::game_id(&item) == b"g1");
    s.return_to_sender(c);
    s.return_to_sender(item);
    s.end();
}
