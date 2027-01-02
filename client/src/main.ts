import { inject as injectAnalytics } from "@vercel/analytics";
import $ from "jquery";
import * as PIXI from "pixi.js-legacy";
import { GameObjectDefs } from "../../shared/defs/register.ts";
import { GameConfig } from "../../shared/gameConfig.ts";
import * as net from "../../shared/net/net.ts";
import type {
    FindGameBody,
    FindGameError,
    FindGameMatchData,
    FindGameResponse,
    GameWsDisconnectReason,
} from "../../shared/types/api.ts";
import { math } from "../../shared/utils/math.ts";
import {
    cleanLoadouts,
    emptyLoadout,
    fitsSlot,
    isEmptyLoadout,
    type LoadoutSlot,
    LoadoutSlots,
    type MatchLoadouts,
} from "../../shared/utils/matchLoadout.ts";
import { Account } from "./account.ts";
import { Ambiance } from "./ambiance.ts";
import { api } from "./api.ts";
import { AudioManager } from "./audioManager.ts";
import { type ConfigKey, ConfigManager, type ConfigType } from "./config.ts";
import { device } from "./device.ts";
import { errorLogManager } from "./errorLogs.ts";
import { Game } from "./game.ts";
import { helpers } from "./helpers.ts";
import { HOSTED_URL_PREFIX } from "./host/hostSession.ts";
import { InputHandler } from "./input.ts";
import { InputBinds, InputBindUi } from "./inputBinds.ts";
import {
    BALANCED_BOT_LEVEL,
    defaultBotsFor,
    fillBotModeSelect,
    LAG_WARNING_BOTS,
    resolveBotMode,
    shownBotPick,
    TEAM_SIZES,
    teamSizePickable,
} from "./offline/offlineModes.ts";
import {
    cleanCustomBots,
    cleanLevelCounts,
    cleanLineups,
    CUSTOM_SQUADS,
    CUSTOM_TEAM,
    type CustomBot,
    LINEUP_NAME_LEN,
    makeOfflineUrl,
    MAX_LEVEL_BOX_BOTS,
    MAX_LINEUPS,
    sameLineup,
} from "./offline/workerConnection.ts";
import { PingTest } from "./pingTest.ts";
import { proxy } from "./proxy.ts";
import { baseResolution, RenderScale } from "./renderScale.ts";
import { gameAccount } from "./replays/gameAccount.ts";
import { ReplaysPage, watchMode } from "./replays/replaysPage.ts";
import { pendingMatches, rememberMatch, setMatchPlayer, syncPlayed } from "./replays/replayStorage.ts";
import { ResourceManager } from "./resources.ts";
import { SDK } from "./sdk/sdk.ts";
import { OFFLINE_MODES, SiteInfo } from "./siteInfo.ts";
import { initGithubChangelog } from "./ui/githubChangelog.ts";
import { HostMenu } from "./ui/hostMenu.ts";
import { LoadoutMenu } from "./ui/loadoutMenu.ts";
import { Localization } from "./ui/localization.ts";
import Menu from "./ui/menu.ts";
import { MenuModal } from "./ui/menuModal.ts";
import { LoadoutDisplay } from "./ui/opponentDisplay.ts";
import { Pass } from "./ui/pass.ts";
import { ProfileUi } from "./ui/profileUi.ts";
import { TeamMenu } from "./ui/teamMenu.ts";
import { loadStaticDomImages } from "./ui/ui2.ts";

/** how long the Play buttons keep trying while the game server wakes up */
const WAKE_WAIT_MS = 90 * 1000;

export class Application {
    nameInput = $("#player-name-input-solo");
    serverSelect = $("#server-select-main");
    playMode0Btn = $("#btn-start-mode-0");
    playMode1Btn = $("#btn-start-mode-1");
    playMode2Btn = $("#btn-start-mode-2");
    playOfflineBtn = $("#btn-start-offline");
    muteBtns = $(".btn-sound-toggle");
    aimLineBtn = $("#btn-game-aim-line");
    masterSliders = $<HTMLInputElement>(".sl-master-volume");
    soundSliders = $<HTMLInputElement>(".sl-sound-volume");
    musicSliders = $<HTMLInputElement>(".sl-music-volume");
    serverWarning = $("#server-warning");
    languageSelect = $<HTMLSelectElement>(".language-select");
    startMenuWrapper = $("#start-menu-wrapper");
    gameAreaWrapper = $("#game-area-wrapper");
    playButtons = $(".play-button-container");
    playLoading = $(".play-loading-outer");
    errorModal = new MenuModal($("#modal-notification"));
    refreshModal = new MenuModal($("#modal-refresh"));
    ipBanModal = new MenuModal($("#modal-ip-banned"));
    loginRequiredModal = new MenuModal($("#modal-login-required"));
    config = new ConfigManager();
    localization = new Localization();

    account!: Account;
    hostMenu?: HostMenu;
    /** redraw the "bots per level" boxes and the Custom Bots list from the settings (after loading a lineup) */
    private refreshLevelBoxes = () => {};
    private refreshCustomBots = () => {};
    loadoutMenu!: LoadoutMenu;
    /** the Replays page, the account and the Play / Spectate switch */
    replaysPage!: ReplaysPage;
    /** the online match being played (its replay is fetched once it's over) */
    matchId = "";
    replaySyncTimer?: ReturnType<typeof setTimeout>;
    pass!: Pass;
    profileUi!: ProfileUi;

    pingTest = new PingTest();
    audioManager = new AudioManager();
    ambience = new Ambiance();

    siteInfo!: SiteInfo;
    teamMenu!: TeamMenu;

    pixi: PIXI.Application<HTMLCanvasElement> | null = null;
    /** draws fewer pixels when a weak graphics chip can't keep up (see renderScale.ts) */
    renderScale = new RenderScale(baseResolution(window.devicePixelRatio));
    private inMatch = false;
    resourceManager: ResourceManager | null = null;
    input: InputHandler | null = null;
    inputBinds: InputBinds | null = null;
    inputBindUi: InputBindUi | null = null;
    game: Game | null = null;
    loadoutDisplay: LoadoutDisplay | null = null;
    domContentLoaded = false;
    configLoaded = false;
    initialized = false;
    active = false;
    sessionId = helpers.random64();
    contextListener = function(e: MouseEvent) {
        e.preventDefault();
    };

    errorMessage = "";
    quickPlayPendingModeIdx = -1;
    findGameAttempts = 0;
    findGameTime = 0;
    pauseTime = 0;
    wasPlayingVideo = false;
    checkedPingTest = false;
    hasFocus = true;
    newsDisplayed = true;

    updateLogoBasedOnLanguage(lang: string) {
        const header = $("#start-row-header");
        if (!header.length) return;
        header.toggleClass("lang-ru", lang === "ru");
    }

    constructor() {
        this.account = new Account(this.config);
        this.loadoutMenu = new LoadoutMenu(this.account, this.localization);
        this.replaysPage = new ReplaysPage(this.audioManager);
        this.replaysPage.addMenuButtons(() => this.refreshUi());
        void gameAccount.check();
        this.scheduleReplaySync(5000);
        this.pass = new Pass(this.account, this.loadoutMenu, this.localization);
        this.profileUi = new ProfileUi(
            this.account,
            this.localization,
            this.loadoutMenu,
            this.errorModal,
        );
        this.siteInfo = new SiteInfo(this.config, this.localization);

        this.teamMenu = new TeamMenu(
            this.config,
            this.pingTest,
            this.siteInfo,
            this.localization,
            this.audioManager,
            this.onTeamMenuJoinGame.bind(this),
            this.onTeamMenuLeave.bind(this),
        );

        const onLoadComplete = () => {
            this.config.load(() => {
                this.configLoaded = true;
                this.tryLoad();
            });
        };
        this.loadBrowserDeps(onLoadComplete);
    }

    async loadBrowserDeps(onLoadCompleteCb: () => void) {
        await SDK.init(this);
        onLoadCompleteCb();
    }

    tryLoad() {
        if (this.domContentLoaded && this.configLoaded && !this.initialized) {
            this.initialized = true;
            // this should be this.config.config.teamAutofill = true???
            // this.config.teamAutoFill = true;
            if (device.mobile) {
                Menu.applyMobileBrowserStyling(device.tablet);
            }
            if (SDK.isSpellSync) {
                this.localization.setLocale(window.spellSync.language);
                this.updateLogoBasedOnLanguage(window.spellSync.language);
            } else {
                const language = this.config.get("language") || this.localization.detectLocale();
                this.config.set("language", language);
                this.localization.setLocale(language);
                this.updateLogoBasedOnLanguage(language);
            }
            this.localization.populateLanguageSelect();
            this.startPingTest();
            this.siteInfo.load();
            // keep the player count fresh while someone is looking at the menu
            setInterval(() => {
                if (this.active && !document.hidden) this.siteInfo.refreshPops();
            }, 30000);
            this.localization.localizeIndex();
            this.account.init();

            this.nameInput.attr("maxLength", net.Constants.PlayerNameMaxLen);

            this.playMode0Btn.on("click", () => {
                SDK.requestMidGameAd(() => {
                    this.tryQuickStartGame(0);
                });
            });
            this.playMode1Btn.on("click", () => {
                SDK.requestMidGameAd(() => {
                    this.tryQuickStartGame(1);
                });
            });
            this.playMode2Btn.on("click", () => {
                SDK.requestMidGameAd(() => {
                    this.tryQuickStartGame(2);
                });
            });
            this.initBotMatchMenu();
            this.initCustomBotsMenu();
            this.initBotLineups();
            this.initMatchLoadoutsMenu();
            // games people host in their browser for friends (see host/hostSession.ts)
            this.hostMenu = new HostMenu(
                this.config,
                () => this.setConfigFromDOM(),
                (joinToken) => this.joinGame({ urls: [`${HOSTED_URL_PREFIX}game`], joinToken }),
                () => cleanCustomBots(this.config.get("customBots")),
                () => cleanLoadouts(this.config.get("matchLoadouts")),
            );
            const buffedRoles = $<HTMLInputElement>("#buffed-roles-checkbox");
            buffedRoles.prop("checked", !!this.config.get("buffedRoles"));
            buffedRoles.on("change", () => {
                this.config.set("buffedRoles", buffedRoles.prop("checked"));
            });
            const probBots = $<HTMLInputElement>("#prob-bots-checkbox");
            probBots.prop("checked", !!this.config.get("probabilityBots"));
            probBots.on("change", () => {
                this.config.set("probabilityBots", probBots.prop("checked"));
            });
            const geared = $<HTMLInputElement>("#geared-start-checkbox");
            geared.prop("checked", !!this.config.get("gearedStart"));
            geared.on("change", () => {
                this.config.set("gearedStart", geared.prop("checked"));
            });
            const spawnAll = $<HTMLInputElement>("#spawn-all-checkbox");
            spawnAll.prop("checked", !!this.config.get("spawnAllBots"));
            spawnAll.on("change", () => {
                this.config.set("spawnAllBots", spawnAll.prop("checked"));
            });
            const paramedicRole = $<HTMLInputElement>("#paramedic-role-checkbox");
            paramedicRole.prop("checked", !!this.config.get("paramedicRole"));
            paramedicRole.on("change", () => {
                this.config.set("paramedicRole", paramedicRole.prop("checked"));
            });
            this.playOfflineBtn.on("click", () => {
                if (this.quickPlayPendingModeIdx !== -1) return;
                this.errorMessage = "";
                this.quickPlayPendingModeIdx = 0;
                this.setConfigFromDOM();
                this.refreshUi();
                const mode = resolveBotMode(this.config.get("botModeIdx")!, this.config.get("botTeamMode")!);
                this.launchOfflineGame(
                    mode.teamMode,
                    mode.mapName,
                    this.getBotCount(mode.mapName, mode.teamMode),
                    true,
                );
            });

            this.serverSelect.on("change", () => {
                const t = this.serverSelect.find(":selected").val();
                this.config.set("region", t as string);
            });
            this.nameInput.on("blur", (_t) => {
                this.setConfigFromDOM();
            });
            this.muteBtns.on("click", (_t) => {
                this.config.set("muteAudio", !this.config.get("muteAudio"));
            });
            this.muteBtns.on("mousedown", (e) => {
                e.stopPropagation();
            });
            $(this.masterSliders).on("mousedown", (e) => {
                e.stopPropagation();
            });
            $(this.soundSliders).on("mousedown", (e) => {
                e.stopPropagation();
            });
            $(this.musicSliders).on("mousedown", (e) => {
                e.stopPropagation();
            });
            this.masterSliders.on("input", (t) => {
                const r = Number($(t.target).val()) / 100;
                this.audioManager.setMasterVolume(r);
                this.config.set("masterVolume", r);
            });
            this.soundSliders.on("input", (t) => {
                const r = Number($(t.target).val()) / 100;
                this.audioManager.setSoundVolume(r);
                this.config.set("soundVolume", r);
            });
            this.musicSliders.on("input", (t) => {
                const r = Number($(t.target).val()) / 100;
                this.audioManager.setMusicVolume(r);
                this.config.set("musicVolume", r);
            });
            this.setupDetailedVolume();
            $(".modal-settings-item")
                .children("input")
                .each((_t, r) => {
                    const a = $(r);
                    a.prop("checked", this.config.get(a.prop("id")));
                });
            $(".modal-settings-item > input:checkbox").on("change", (t) => {
                const r = $(t.target);
                this.config.set(r.prop("id"), r.is(":checked"));
            });
            $(".btn-fullscreen-toggle").on("click", () => {
                helpers.toggleFullScreen();
            });
            this.languageSelect.on("change", (t) => {
                const r = t.target.value;
                if (r) {
                    this.config.set("language", r as ConfigType["language"]);
                    if (SDK.isSpellSync && window.spellSync) {
                        window.spellSync.changeLanguage(r);
                    }
                    this.updateLogoBasedOnLanguage(r);
                }
            });
            $("#btn-create-team").on("click", () => {
                this.tryJoinTeam(true);
            });
            $("#btn-team-mobile-link-join").on("click", () => {
                let t = $<HTMLInputElement>("#team-link-input").val()!.trim()!;
                const r = t.indexOf("#");
                if (r >= 0) {
                    t = t.slice(r + 1);
                }
                if (t.length > 0) {
                    $("#team-mobile-link").css("display", "none");
                    this.tryJoinTeam(false, t);
                } else {
                    $("#team-mobile-link-desc").css("display", "none");
                    $("#team-mobile-link-warning").css("display", "none").fadeIn(100);
                }
            });
            $("#btn-team-leave").on("click", () => {
                if (window.history) {
                    window.history.replaceState("", "", "/");
                }
                $("#news-block").css("display", "block");
                this.game?.free();
                this.teamMenu.leave();
            });

            // hide pass and show news by default if login is unsupported
            const loginSupported = !SDK.isAnySDK && proxy.anyLoginSupported();
            if (loginSupported) {
                $("#news-wrapper").hide();
                $("#pass-wrapper").show();
                this.newsDisplayed = false;
            } else {
                $(".right-column-toggle").hide();
                $("#news-wrapper").show();
                $("#pass-wrapper").hide();
                this.newsDisplayed = true;
            }

            const currentNews = $("#news-current").data("date");
            const currentNewsTime = new Date(currentNews).getTime();
            $(".right-column-toggle").on("click", () => {
                if (this.newsDisplayed) {
                    $("#news-wrapper").fadeOut(250);
                    $("#pass-wrapper").fadeIn(250);
                } else {
                    this.config.set("lastNewsTimestamp", currentNewsTime);
                    $(".news-toggle").find(".account-alert").css("display", "none");
                    $("#news-wrapper").fadeIn(250);
                    $("#pass-wrapper").fadeOut(250);
                }
                this.newsDisplayed = !this.newsDisplayed;
            });
            initGithubChangelog();
            const lastSeenNewsTime = this.config.get("lastNewsTimestamp")!;
            if (currentNewsTime > lastSeenNewsTime) {
                $(".news-toggle").find(".account-alert").css("display", "block");
            }
            this.setDOMFromConfig();
            this.setAppActive(true);
            const domCanvas = document.querySelector<HTMLCanvasElement>("#cvs")!;

            const rendererRes = this.renderScale.res;

            if (device.os == "ios") {
                PIXI.settings.PRECISION_FRAGMENT = PIXI.PRECISION.HIGH;
            }

            const createPixiApplication = (forceCanvas: boolean) => {
                return new PIXI.Application<HTMLCanvasElement>({
                    width: window.innerWidth,
                    height: window.innerHeight,
                    view: domCanvas,
                    antialias: false,
                    resolution: rendererRes,
                    hello: true,
                    forceCanvas,
                });
            };
            let pixi = null;
            try {
                pixi = createPixiApplication(false);
            } catch (_e) {
                pixi = createPixiApplication(true);
            }
            this.pixi = pixi;
            this.pixi.renderer.events.destroy();
            this.pixi.ticker.add(this.update, this);
            this.pixi.renderer.background.color = 7378501;
            this.resourceManager = new ResourceManager(
                this.pixi.renderer,
                this.audioManager,
                this.config,
            );
            this.resourceManager.loadMapAssets("main");
            this.input = new InputHandler(document.getElementById("game-touch-area")!);
            this.inputBinds = new InputBinds(this.input, this.config);
            this.inputBindUi = new InputBindUi(
                this.input,
                this.inputBinds,
                this.localization,
            );
            const onJoin = () => {
                this.loadoutDisplay!.free();
                this.game!.init();
                this.onResize();
                this.findGameAttempts = 0;
                this.ambience.onGameStart();
            };
            const onQuit = (errMsg?: GameWsDisconnectReason) => {
                if (this.game!.m_updatePass) {
                    this.pass.scheduleUpdatePass(this.game!.m_updatePassDelay);
                }
                this.game!.free();
                this.errorMessage = errMsg ? this.getErrorString(errMsg, "host_closed") : "";
                this.teamMenu.onGameComplete(this.errorMessage);
                this.hostMenu?.onGameComplete();
                this.ambience.onGameComplete(this.audioManager);
                this.ambience.setMap(this.siteInfo?.info?.clientTheme || "main", this.audioManager);
                this.matchId = "";
                // (the match may still be going: its replay is fetched once it's over)
                this.scheduleReplaySync(10000);
                this.setAppActive(true);
                this.setPlayLockout(false);

                if (errMsg == "invalid_protocol") {
                    this.showInvalidProtocolModal();
                }
                if (errMsg == "behind_proxy" || errMsg == "ip_banned") {
                    this.showErrorModal(errMsg);
                }
                if (errMsg) {
                    console.warn("Quitting", errMsg);
                }

                SDK.gamePlayStop();
            };
            this.game = new Game(
                this.pixi,
                this.audioManager,
                this.localization,
                this.config,
                this.input,
                this.inputBinds,
                this.inputBindUi,
                this.ambience,
                this.resourceManager,
                onJoin,
                onQuit,
            );
            this.game.onJoinedMatch = (playerId) => {
                if (this.matchId) setMatchPlayer(this.matchId, playerId);
            };
            this.loadoutDisplay = new LoadoutDisplay(
                this.pixi,
                this.audioManager,
                this.config,
                this.inputBinds,
                this.account,
            );

            if (this.pixi.renderer.type === PIXI.RENDERER_TYPE.WEBGL) {
                this.pixi.view.addEventListener("webglcontextrestored", () => {
                    if (this.game?.initialized && this.game.m_map.mapLoaded) {
                        this.game.m_map.renderMap(this.pixi!.renderer, false);
                    }
                });
            }

            this.loadoutMenu.loadoutDisplay = this.loadoutDisplay;
            this.onResize();
            this.tryJoinTeam(false);
            Menu.setupModals(this.inputBinds, this.inputBindUi);
            this.onConfigModified();
            this.config.addModifiedListener(this.onConfigModified.bind(this));
            loadStaticDomImages();

            SDK.gameLoadComplete();

            this.tryJoinGameFromParam();
        }
    }

    onUnload() {
        this.teamMenu.leave();
    }

    onResize() {
        device.onResize();
        Menu.onResize();
        this.loadoutMenu.onResize();
        this.pixi?.renderer.resize(device.screenWidth, device.screenHeight);
        if (this.game?.initialized) {
            this.game.resize();
        }
        if (this.loadoutDisplay?.initialized) {
            this.loadoutDisplay.resize();
        }
        this.refreshUi();
    }

    startPingTest() {
        const regions = this.config.get("regionSelected")
            ? [this.config.get("region")!]
            : this.pingTest.getRegionList();
        this.pingTest.start(regions);
    }

    setAppActive(active: boolean) {
        this.active = active;
        this.quickPlayPendingModeIdx = -1;
        this.refreshUi();

        // Certain systems, like the account, can throw errors
        // while the user is already in a game.
        // Seeing these errors when returning to the menu would be
        // confusing, so we'll hide the modal instead.
        if (active) {
            this.errorModal.hide();
        }
    }

    setPlayLockout(lock: boolean) {
        let delay = lock ? 0 : 1000;
        if (IS_DEV) {
            delay = 0;
        }
        this.playButtons
            .stop()
            .delay(delay)
            .animate(
                {
                    opacity: lock ? 0.5 : 1,
                },
                IS_DEV ? 0 : 250,
            );
        this.playLoading
            .stop()
            .delay(delay)
            .animate(
                {
                    opacity: lock ? 1 : 0,
                },
                {
                    duration: IS_DEV ? 0 : 250,
                    start: () => {
                        this.playLoading.css({
                            "pointer-events": lock ? "initial" : "none",
                        });
                    },
                },
            );
    }

    onTeamMenuJoinGame(data: FindGameMatchData) {
        this.waitOnAccount(() => {
            this.joinGame(data);
        });
    }

    onTeamMenuLeave(errTxt?: string) {
        if (errTxt && window.history) {
            window.history.replaceState("", "", "/");
        }

        this.errorMessage = errTxt || "";
        this.setDOMFromConfig();
        this.refreshUi();
    }

    // Config
    setConfigFromDOM() {
        const playerName = helpers.sanitizeNameInput(this.nameInput.val() as string);
        this.config.set("playerName", playerName);
        const region = this.serverSelect.find(":selected").val();
        this.config.set("region", region as string);
    }

    setDOMFromConfig() {
        if (SDK.isAnySDK && !this.config.get("playerName")) {
            SDK.getPlayerName().then((username) => {
                if (!username) return;
                this.config.set("playerName", username);
                this.nameInput.val(username);
            });
        }

        this.nameInput.val(this.config.get("playerName")!);
        this.serverSelect.find("option").each((_i, ele) => {
            const spellSyncLang = SDK.isSpellSync && window.spellSync.language;
            const configRegion = this.config.get("region");
            ele.selected = spellSyncLang
                ? ele.value === spellSyncLang
                : ele.value === configRegion;
        });
        this.languageSelect.val(this.localization.getLocale());
    }

    /** The "Detailed Volume" sliders (in the settings, and in the match's menu): one for each kind of sound. */
    setupDetailedVolume() {
        const channels: Array<[string, string]> = [
            ["activePlayer", "Your Sounds"],
            ["otherPlayers", "Other Players"],
            ["hits", "Hits"],
            ["sfx", "Explosions + Effects"],
            ["ambient", "Ambient"],
            ["ui", "Menus + Alerts"],
        ];
        $(".js-detailed-volume").each((_i, el) => {
            const box = $(el);
            for (const [channel, label] of channels) {
                const item = $("<div>").addClass(box.data("item-class"));
                item.append($("<p>").addClass(box.data("text-class")).text(label));
                const slider = $<HTMLInputElement>("<input type=\"range\" min=\"0\" max=\"100\">")
                    .addClass("slider sl-channel-volume")
                    .attr("data-channel", channel);
                // (don't let the drag reach the game, or move the menus)
                slider.on("mousedown", (e) => e.stopPropagation());
                slider.on("input", () => {
                    const volumes = { ...this.config.get("channelVolumes")! };
                    volumes[channel] = Number(slider.val()) / 100;
                    this.config.set("channelVolumes", volumes);
                });
                box.append(item.append(slider));
            }
        });
        this.applyChannelVolumes();
    }

    applyChannelVolumes() {
        const volumes = this.config.get("channelVolumes")!;
        this.audioManager.channelVolumes = volumes;
        $(".sl-channel-volume").each((_i, el) => {
            const v = volumes[el.getAttribute("data-channel") ?? ""] ?? 1;
            // (not the one being dragged: that would fight the mouse)
            if (document.activeElement !== el) (el as HTMLInputElement).value = `${Math.round(v * 100)}`;
        });
    }

    onConfigModified(key?: ConfigKey) {
        if (!key || key === "channelVolumes") this.applyChannelVolumes();

        if (key === "colorblindShapes" && this.game?.initialized) {
            // takes effect straight away, mid-match too
            const playerBarn = this.game.m_playerBarn;
            playerBarn.colorblindShapes = this.config.get("colorblindShapes")!;
            for (const player of playerBarn.playerPool.m_getPool()) player.visualsDirty = true;
        }

        const muteAudio = this.config.get("muteAudio")!;
        if (muteAudio != this.audioManager.mute) {
            this.muteBtns.removeClass(muteAudio ? "audio-on-icon" : "audio-off-icon");
            this.muteBtns.addClass(muteAudio ? "audio-off-icon" : "audio-on-icon");
            this.audioManager.setMute(muteAudio);
        }

        const masterVolume = this.config.get("masterVolume")!;
        this.masterSliders.val(masterVolume * 100);
        this.audioManager.setMasterVolume(masterVolume);

        const soundVolume = this.config.get("soundVolume")!;
        this.soundSliders.val(soundVolume * 100);
        this.audioManager.setSoundVolume(soundVolume);

        const musicVolume = this.config.get("musicVolume")!;
        this.musicSliders.val(musicVolume * 100);
        this.audioManager.setMusicVolume(musicVolume);

        if (key == "language") {
            const language = this.config.get("language")!;
            this.localization.setLocale(language);
            this.updateLogoBasedOnLanguage(language);
        }

        if (key == "region") {
            this.config.set("regionSelected", true);
            this.startPingTest();
        }

        if (key == "highResTex") {
            location.reload();
        }

        if (key == "clientTheme") {
            if (!this.game?.initialized) {
                this.ambience.setMap(this.config.get("clientTheme") || "main", this.audioManager);
            }
        }

        if (key === "debugHUD") {
            this.game?.debugHUD?.onConfigModified();
        }
    }

    refreshUi() {
        this.startMenuWrapper.css("display", this.active ? "flex" : "none");
        this.gameAreaWrapper.css({
            display: this.active ? "none" : "block",
            opacity: this.active ? 0 : 1,
        });
        if (this.active) {
            $("body").removeClass("user-select-none");
            document.removeEventListener("contextmenu", this.contextListener);
        } else {
            $("body").addClass("user-select-none");
            $("#start-main").stop(true);
            document.addEventListener("contextmenu", this.contextListener);
        }

        // Hide the left section if on mobile, oriented portrait, and viewing create team
        $("#ad-block-left").css(
            "display",
            !device.isLandscape && this.teamMenu.active ? "none" : "block",
        );

        // Warning
        const hasError = this.active && this.errorMessage != "";
        this.serverWarning.css({
            display: "block",
            opacity: hasError ? 1 : 0,
        });
        this.serverWarning.html(this.errorMessage);

        const updateButton = (ele: JQuery<HTMLElement>, gameModeIdx: number) => {
            ele.html(
                this.quickPlayPendingModeIdx === gameModeIdx
                    ? "<div class=\"ui-spinner\"></div>"
                    : this.localization.translate(ele.data("l10n")),
            );
        };

        updateButton(this.playMode0Btn, 0);
        updateButton(this.playMode1Btn, 1);
        updateButton(this.playMode2Btn, 2);
    }

    waitOnAccount(cb: () => void) {
        if (this.account.requestsInFlight == 0) {
            cb();
        } else {
            // Wait some maximum amount of time for pending account requests
            const timeout = setTimeout(() => {
                runOnce();
                errorLogManager.storeGeneric("account", "wait_timeout");
            }, 2500);
            const runOnce = () => {
                cb();
                clearTimeout(timeout);
                this.account.removeEventListener("requestsComplete", runOnce);
            };
            this.account.addEventListener("requestsComplete", runOnce);
        }
    }

    tryJoinTeam(create: boolean, url?: string) {
        if (this.active && this.quickPlayPendingModeIdx === -1) {
            // Join team if the url contains a team address
            let roomUrl = url || window.location.hash.slice(1);

            const sdkRoom = SDK.getRoomInviteParam();
            if (sdkRoom) {
                roomUrl = sdkRoom;
                create = false;
            }

            if (create || roomUrl != "") {
                // The main menu and squad menus have separate
                // DOM elements for input, such as player name and
                // selected region. We will stash the menu values
                // into the config so the team menu can read them.
                this.setConfigFromDOM();
                this.teamMenu.connect(create, roomUrl);
                this.refreshUi();
            }
        }
    }

    tryQuickStartGame(gameModeIdx: number) {
        if (this.quickPlayPendingModeIdx === -1) {
            // Update UI to display a spinner on the play button
            this.errorMessage = "";
            this.quickPlayPendingModeIdx = gameModeIdx;
            this.setConfigFromDOM();
            this.refreshUi();

            // No game servers configured for this build (e.g. a static-only deploy): play vs bots in the browser
            if (Object.keys(GAME_REGIONS).length === 0) {
                this.startOfflineGame(gameModeIdx);
                return;
            }

            // Wait some amount of time if we've recently attempted to
            // find a game to prevent spamming the server
            let delay = 0;
            if (this.findGameAttempts > 0 && Date.now() - this.findGameTime < 30000) {
                delay = Math.min(this.findGameAttempts * 2.5 * 1000, 7500);
            } else {
                this.findGameAttempts = 0;
            }
            this.findGameTime = Date.now();
            this.findGameAttempts++;

            // the delay is annoying on dev
            if (IS_DEV) {
                delay = 0;
            }

            const version = GameConfig.protocolVersion;
            let region = this.config.get("region")!;
            const paramRegion = helpers.getParameterByName("region");
            if (paramRegion !== undefined && paramRegion.length > 0) {
                region = paramRegion;
            }
            let zones = this.pingTest.getZones(region);
            const paramZone = helpers.getParameterByName("zone");
            if (paramZone !== undefined && paramZone.length > 0) {
                zones = [paramZone];
            }

            const matchArgs: FindGameBody = {
                version,
                region,
                zones,
                playerCount: 1,
                autoFill: true,
                gameModeIdx,
                spectate: watchMode(),
            };

            // the server sleeps when nobody's played for a while (free hosting) and takes up to a minute to wake:
            // keep asking until it's up rather than giving up (bot matches are in the Offline box)
            const wakeStart = Date.now();
            const tryQuickStartGameImpl = () => {
                this.waitOnAccount(() => {
                    this.findGame(matchArgs, {
                        error: (err) => {
                            if (err === "find_game_failed" && Date.now() - wakeStart < WAKE_WAIT_MS) {
                                this.errorMessage = "Waking up the game server, this can take up to a minute...";
                                this.refreshUi();
                                setTimeout(tryQuickStartGameImpl, 3000);
                                return;
                            }
                            this.onJoinGameError(err);
                            if (err === "find_game_failed") {
                                this.errorMessage =
                                    "Couldn't reach the game server. Try again in a moment, or play vs bots in the Offline box.";
                                this.refreshUi();
                            }
                        },
                        success: (data) => {
                            this.errorMessage = "";
                            this.refreshUi();
                            if (data.gameId) {
                                this.matchId = data.gameId;
                                rememberMatch({
                                    gameId: data.gameId,
                                    apiUrl: api.resolveUrl(""),
                                    playerId: 0,
                                    spectated: !!matchArgs.spectate,
                                });
                            }
                            this.joinGame({ ...data, spectate: !!matchArgs.spectate });
                        },
                        ban: (ban) => {
                            this.showIpBanModal(ban);
                        },
                    });
                });
            };

            if (delay == 0) {
                // We can improve findGame responsiveness by ~30 ms by skipping
                // the 0ms setTimeout
                tryQuickStartGameImpl();
            } else {
                setTimeout(() => {
                    tryQuickStartGameImpl();
                }, delay);
            }
        }
    }

    /** Starts a match against bots that runs entirely in this browser (see offline/offlineWorker.ts). */
    startOfflineGame(gameModeIdx: number) {
        // site info may not have loaded (e.g. API server unreachable), fall back to the offline defaults
        const mode = this.siteInfo.info.modes?.[gameModeIdx] ?? OFFLINE_MODES[gameModeIdx] ?? OFFLINE_MODES[0];
        // (the bot level boxes count here too)
        this.launchOfflineGame(mode.teamMode, mode.mapName, this.getBotCount(mode.mapName, mode.teamMode), true);
    }

    launchOfflineGame(teamMode: number, mapName: string, botCount = 0, useLevelBoxes = false) {
        // empty level boxes: the mode's usual number of bots, at mixed levels
        const levels = useLevelBoxes ? this.levelCounts() : undefined;
        const botLevel = useLevelBoxes ? BALANCED_BOT_LEVEL : this.config.get("botLevel")!;
        this.joinGame({
            urls: [
                makeOfflineUrl(
                    teamMode,
                    mapName,
                    botCount,
                    botLevel,
                    this.customBots(),
                    levels,
                    !!this.config.get("probabilityBots"),
                    !!this.config.get("gearedStart"),
                    cleanLoadouts(this.config.get("matchLoadouts")),
                    watchMode(),
                    !!this.config.get("spawnAllBots"),
                ),
            ],
            joinToken: `offline-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            spectate: watchMode(),
        });
    }

    /** The "bots per level" boxes (10 numbers, adding up to 400 at most). */
    levelCounts(): number[] {
        return cleanLevelCounts(this.config.get("botLevelCounts"));
    }

    /**
     * How many bots the match gets when the level boxes are all empty: the mode's usual number (never fewer than the
     * player's own bots, so they all get in). With the boxes filled in, they decide it (see planBots).
     */
    getBotCount(mapName: string, teamMode: number) {
        const count = Math.max(defaultBotsFor(mapName, teamMode), this.customBots().length);
        return Math.min(count, MAX_LEVEL_BOX_BOTS);
    }

    /** The player's own named bots, if they're switched on. */
    customBots(): CustomBot[] {
        return this.config.get("customBotsOn") ? cleanCustomBots(this.config.get("customBots")) : [];
    }

    /** The "Custom Bots" window: the player's own bot names, each with its own level. */
    initCustomBotsMenu() {
        const modal = new MenuModal($("#modal-custom-bots"));
        const list = $("#custom-bots-list");
        const nameInput = $<HTMLInputElement>("#custom-bot-name");
        const levelSelect = $<HTMLSelectElement>("#custom-bot-level");
        const teamSelect = $<HTMLSelectElement>("#custom-bot-team");
        const error = $("#custom-bots-error");
        const onToggle = $<HTMLInputElement>("#custom-bots-on");
        const maxBots = MAX_LEVEL_BOX_BOTS;

        const LEVEL_NAMES: Record<number, string> = {
            1: "Beginner",
            3: "Casual",
            5: "Average",
            7: "Skilled",
            9: "Expert",
            10: "Hardest",
        };
        const levelOptions = (select: JQuery<HTMLSelectElement>, value: number) => {
            select.empty();
            select.append($("<option>").val("0").text("Match level"));
            for (let l = 1; l <= 10; l++) {
                select.append($("<option>").val(`${l}`).text(LEVEL_NAMES[l] ? `${l} - ${LEVEL_NAMES[l]}` : `${l}`));
            }
            select.val(`${value}`);
        };
        const teamOptions = (select: JQuery<HTMLSelectElement>, value: number) => {
            select.empty();
            select.append($("<option>").val(`${CUSTOM_TEAM.random}`).text("Random"));
            select.append($("<option>").val(`${CUSTOM_TEAM.mine}`).text("My team"));
            select.append($("<option>").val(`${CUSTOM_TEAM.enemy}`).text("Enemy"));
            for (let s = 1; s <= CUSTOM_SQUADS; s++) select.append($("<option>").val(`${s}`).text(`Squad ${s}`));
            select.val(`${value}`);
        };

        const saved = () => cleanCustomBots(this.config.get("customBots"));
        const save = (bots: CustomBot[]) => {
            this.config.set("customBots", bots);
            render();
        };

        const summary = () => {
            const bots = saved();
            const on = !!this.config.get("customBotsOn");
            $("#custom-bots-count").text(bots.length ? `(${on ? bots.length : "off"})` : "");
            $("#custom-bots-total").text(
                bots.length ? `${bots.length} bot${bots.length === 1 ? "" : "s"}${on ? "" : " (switched off)"}` : "",
            );
            $("#custom-bots-empty").css("display", bots.length ? "none" : "block");
            // the bot count slider never goes below the custom bots, so it reflects the change
            $("#bot-mode-select").trigger("change");
        };

        const render = () => {
            const bots = saved();
            list.empty();
            bots.forEach((bot, i) => {
                const row = $("<div>").addClass("custom-bot-row");
                const name = $<HTMLInputElement>("<input>")
                    .attr({ type: "text", maxLength: net.Constants.PlayerNameMaxLen, spellcheck: "false" })
                    .val(bot.name);
                name.on("change", () => {
                    const next = saved();
                    const value = String(name.val()).trim();
                    const clash = next.some((b, j) => j !== i && b.name.toLowerCase() === value.toLowerCase());
                    if (!value || clash) {
                        error.text(!value ? "A bot needs a name." : `There's already a bot called "${value}".`);
                        name.val(next[i].name);
                        return;
                    }
                    error.text("");
                    next[i].name = value;
                    save(next);
                });
                const level = $<HTMLSelectElement>("<select>");
                levelOptions(level, bot.level);
                level.on("change", () => {
                    const next = saved();
                    next[i].level = Number(level.val());
                    save(next);
                });
                const team = $<HTMLSelectElement>("<select>").addClass("custom-bot-team");
                teamOptions(team, bot.team);
                team.on("change", () => {
                    const next = saved();
                    next[i].team = Number(team.val());
                    save(next);
                });
                const remove = $("<button>").addClass("custom-bot-remove").attr("title", "Remove").text("\u2715");
                remove.on("click", () => {
                    const next = saved();
                    next.splice(i, 1);
                    save(next);
                });
                row.append(name, level, team, remove);
                list.append(row);
            });
            summary();
        };

        const add = () => {
            const bots = saved();
            const level = Number(levelSelect.val()) || 0;
            const team = Number(teamSelect.val()) || 0;
            const names = String(nameInput.val()).split(",").map((n) => n.trim()).filter(Boolean);
            if (!names.length) {
                error.text("Type a name first.");
                return;
            }
            const skipped: string[] = [];
            for (const raw of names) {
                const name = raw.slice(0, net.Constants.PlayerNameMaxLen);
                if (bots.length >= maxBots) {
                    skipped.push(name);
                } else if (bots.some((b) => b.name.toLowerCase() === name.toLowerCase())) {
                    skipped.push(name);
                } else {
                    bots.push({ name, level, team });
                }
            }
            error.text(skipped.length ? `Skipped (already there or list full): ${skipped.join(", ")}` : "");
            nameInput.val("");
            save(bots);
            list.scrollTop(list.prop("scrollHeight"));
            nameInput.trigger("focus");
        };

        // typing a name mustn't set off menu hotkeys
        list.on("keydown", "input", (e) => e.stopPropagation());
        levelOptions(levelSelect, 0);
        teamOptions(teamSelect, CUSTOM_TEAM.random);
        onToggle.prop("checked", !!this.config.get("customBotsOn"));
        onToggle.on("change", () => {
            this.config.set("customBotsOn", onToggle.prop("checked"));
            summary();
        });
        $("#btn-custom-bot-add").on("click", add);
        nameInput.on("keydown", (e) => {
            e.stopPropagation();
            if (e.key === "Enter") add();
        });
        // a second click to be sure (not confirm(), which browsers can block)
        let clearArmed = 0;
        $("#btn-custom-bots-clear").on("click", (e) => {
            if (!saved().length) return;
            const btn = $(e.currentTarget);
            if (Date.now() > clearArmed) {
                clearArmed = Date.now() + 3000;
                const text = btn.text();
                btn.text("Sure? Click again");
                setTimeout(() => btn.text(text), 3000);
                return;
            }
            clearArmed = 0;
            save([]);
        });
        $("#btn-custom-bots").on("click", () => {
            error.text("");
            modal.show();
        });
        this.refreshCustomBots = () => {
            onToggle.prop("checked", !!this.config.get("customBotsOn"));
            render();
        };
        render();
    }

    /**
     * Saved bot lineups: the named bots and the level boxes, saved under a name to switch back to later. Saved, loaded
     * and deleted at the top of the Custom Bots window; the home page has a menu to switch between them.
     */
    initBotLineups() {
        const quick = $<HTMLSelectElement>("#bot-lineup-select");
        const inModal = $<HTMLSelectElement>("#custom-bots-lineup");
        const error = $("#custom-bots-error");
        const lineups = () => cleanLineups(this.config.get("botLineups"));
        const current = () => ({ bots: cleanCustomBots(this.config.get("customBots")), levels: this.levelCounts() });
        /** the lineup last loaded or saved (the current bots may have been changed since) */
        const active = () => lineups().find((l) => l.name === this.config.get("activeLineup"));
        const hasBots = (l: { bots: CustomBot[]; levels: number[] }) => l.bots.length > 0 || l.levels.some((n) => n);

        // Questions are asked in the window itself: browsers can block prompt() and confirm() (after a few, or for
        // good with "prevent this page from creating dialogs"), and then Save silently did nothing
        const askBox = $("#lineup-ask");
        const nameInput = $<HTMLInputElement>("#lineup-name");
        let onYes: ((name: string) => void) | undefined;
        const ask = (text: string, yes: string, then: (name: string) => void, withName = false) => {
            $("#lineup-ask-text").text(text);
            nameInput.toggle(withName).val("");
            $("#btn-lineup-yes").text(yes).toggleClass("danger", yes === "Delete");
            onYes = then;
            askBox.prop("hidden", false);
            // (from the home page's lineup menu: the question is in the Custom Bots window)
            if (!$("#modal-custom-bots").is(":visible")) $("#btn-custom-bots").trigger("click");
            if (withName) nameInput.trigger("focus");
        };
        const closeAsk = () => {
            askBox.prop("hidden", true);
            onYes = undefined;
        };
        $("#btn-lineup-yes").on("click", () => {
            const then = onYes;
            const name = String(nameInput.val() ?? "");
            closeAsk();
            then?.(name);
        });
        $("#btn-lineup-no").on("click", closeAsk);
        nameInput.on("keydown", (e) => {
            e.stopPropagation();
            if (e.key === "Enter") $("#btn-lineup-yes").trigger("click");
            else if (e.key === "Escape") closeAsk();
        });
        let statusTimer: ReturnType<typeof setTimeout> | undefined;
        const status = (text: string) => {
            $("#lineup-status").text(text);
            clearTimeout(statusTimer);
            statusTimer = setTimeout(() => $("#lineup-status").text(""), 3000);
        };

        const fill = () => {
            const list = lineups();
            const act = active();
            const edited = !!act && !sameLineup(act, current());
            for (const select of [quick, inModal]) {
                select.empty();
                if (!act) {
                    select.append($("<option>").val("").text(select === quick ? "Switch lineup..." : "(not saved)"));
                }
                for (const l of list) {
                    const label = `${l.name}${l.name === act?.name && edited ? " (changed)" : ""}`;
                    select.append($("<option>").val(l.name).text(label));
                }
                select.val(act?.name ?? "");
            }
            quick.prop("hidden", !list.length);
            $("#btn-lineup-delete").toggleClass("disabled", !act);
            $("#btn-lineup-save").text(act ? "Save" : "Save as...");
            $("#btn-lineup-save-as").toggle(!!act);
        };

        const load = (name: string) => {
            const l = lineups().find((x) => x.name === name);
            if (!l || (l.name === active()?.name && sameLineup(l, current()))) return fill();
            const cur = current();
            const kept = lineups().some((x) => sameLineup(x, cur));
            if (hasBots(cur) && !kept) {
                fill();
                ask(
                    `Your current bots aren't saved as a lineup. Switch to "${l.name}" anyway?`,
                    "Switch",
                    () => use(l),
                );
                return;
            }
            use(l);
        };
        const use = (l: ReturnType<typeof lineups>[number]) => {
            this.config.set("customBots", l.bots);
            this.config.set("botLevelCounts", l.levels);
            if (l.bots.length) this.config.set("customBotsOn", true);
            this.config.set("activeLineup", l.name);
            error.text("");
            this.refreshCustomBots();
            this.refreshLevelBoxes();
        };

        const store = (name: string) => {
            const list = lineups();
            const idx = list.findIndex((l) => l.name.toLowerCase() === name.toLowerCase());
            const entry = { name, ...current() };
            if (idx >= 0) {
                list[idx] = entry;
            } else if (list.length >= MAX_LINEUPS) {
                error.text(`You can save up to ${MAX_LINEUPS} lineups. Delete one first.`);
                return;
            } else {
                list.push(entry);
            }
            error.text("");
            this.config.set("botLineups", list);
            this.config.set("activeLineup", entry.name);
            status(`Saved "${entry.name}" ✓`);
        };
        const saveAs = (typed: string) => {
            const name = typed.trim().slice(0, LINEUP_NAME_LEN);
            if (!name) {
                error.text("A lineup needs a name.");
                return;
            }
            const clash = lineups().find((l) => l.name.toLowerCase() === name.toLowerCase());
            if (clash) ask(`Replace the saved lineup "${clash.name}"?`, "Replace", () => store(name));
            else store(name);
        };
        const save = (asNew: boolean) => {
            const act = active();
            if (asNew || !act) ask("Name for this lineup:", "Save", saveAs, true);
            else store(act.name);
        };

        const remove = () => {
            const act = active();
            if (!act) return;
            ask(`Delete the saved lineup "${act.name}"? The bots you have now stay as they are.`, "Delete", () => {
                this.config.set("botLineups", lineups().filter((l) => l.name !== act.name));
                this.config.set("activeLineup", "");
                status(`Deleted "${act.name}"`);
            });
        };

        for (const select of [quick, inModal]) {
            select.on("change", () => load(String(select.val() ?? "")));
            select.on("keydown", (e) => e.stopPropagation());
        }
        $("#btn-lineup-save").on("click", () => save(false));
        $("#btn-lineup-save-as").on("click", () => save(true));
        $("#btn-lineup-delete").on("click", remove);
        this.config.addModifiedListener((key) => {
            if (key === "customBots" || key === "botLevelCounts" || key === "botLineups" || key === "activeLineup") {
                fill();
            }
        });
        fill();
    }

    /** The "Loadouts" window: items for the player and for the bots, handed out 10 seconds into a bot match. */
    initMatchLoadoutsMenu() {
        const modal = new MenuModal($("#modal-match-loadouts"));
        const grid = $("#match-loadouts-grid");
        const keep = $<HTMLInputElement>("#match-loadouts-keep");
        const SLOT_NAMES: Record<LoadoutSlot, string> = {
            primary: "Primary",
            secondary: "Secondary",
            melee: "Melee",
            throwable: "Throwable",
            helmet: "Helmet",
            chest: "Vest",
            backpack: "Backpack",
            scope: "Scope",
            perk: "Perk 1",
            perk2: "Perk 2",
            perk3: "Perk 3",
            perk4: "Perk 4",
            perk5: "Perk 5",
            perk6: "Perk 6",
            perk7: "Perk 7",
            perk8: "Perk 8",
        };
        const nameOf = (type: string) => {
            const def = GameObjectDefs.typeToDef(type) as { name?: string };
            return this.localization.translate(`game-${type}`) || def.name || type;
        };
        // every item that fits each slot, by name (the type too where two share a name)
        const options = {} as Record<LoadoutSlot, Array<{ type: string; label: string }>>;
        for (const slot of Object.keys(LoadoutSlots) as LoadoutSlot[]) {
            const types = GameObjectDefs.getAllTypes().filter((t) => {
                const def = GameObjectDefs.typeToDef(t) as { noDrop?: boolean };
                return fitsSlot(slot, t) && !def.noDrop && t !== "fists";
            });
            const counts = new Map<string, number>();
            for (const t of types) counts.set(nameOf(t), (counts.get(nameOf(t)) ?? 0) + 1);
            options[slot] = types
                .map((type) => {
                    const name = nameOf(type);
                    return { type, label: counts.get(name)! > 1 ? `${name} (${type})` : name };
                })
                .sort((a, b) => a.label.localeCompare(b.label));
        }

        const saved = (): MatchLoadouts => {
            const l = cleanLoadouts(this.config.get("matchLoadouts"));
            return {
                player: l?.player ?? emptyLoadout(),
                bots: l?.bots ?? emptyLoadout(),
                keepOnDeath: this.config.get("matchLoadouts")?.keepOnDeath !== false,
            };
        };
        const selects: Array<{ who: "player" | "bots"; slot: LoadoutSlot; el: JQuery<HTMLSelectElement> }> = [];
        const render = () => {
            const l = saved();
            for (const s of selects) s.el.val(l[s.who][s.slot]);
            keep.prop("checked", l.keepOnDeath);
            const used = Object.values(l.player).filter(Boolean).length + Object.values(l.bots).filter(Boolean).length;
            $("#match-loadouts-count").text(used ? `(${used})` : "");
        };
        const save = () => {
            const l = saved();
            for (const s of selects) l[s.who][s.slot] = s.el.val() as string;
            l.keepOnDeath = keep.prop("checked");
            this.config.set("matchLoadouts", l);
            render();
        };

        for (const slot of Object.keys(LoadoutSlots) as LoadoutSlot[]) {
            grid.append($("<span>").addClass("match-loadouts-slot").text(SLOT_NAMES[slot]));
            for (const who of ["player", "bots"] as const) {
                const el = $<HTMLSelectElement>("<select>");
                el.append($("<option>").val("").text("-"));
                for (const o of options[slot]) el.append($("<option>").val(o.type).text(o.label));
                el.on("change", save);
                el.on("keydown", (e) => e.stopPropagation());
                grid.append(el);
                selects.push({ who, slot, el });
            }
        }
        keep.on("change", save);
        $("#btn-match-loadouts-clear").on("click", () => {
            const l = saved();
            if (isEmptyLoadout(l.player) && isEmptyLoadout(l.bots)) return;
            const cleared = { player: emptyLoadout(), bots: emptyLoadout(), keepOnDeath: l.keepOnDeath };
            this.config.set("matchLoadouts", cleared);
            render();
        });
        $("#btn-match-loadouts").on("click", () => {
            render();
            modal.show();
        });
        render();
    }

    /** Sets up the "Play vs Bots" menu: mode select and a box per bot level for how many bots of it. */
    initBotMatchMenu() {
        const modeSelect = $<HTMLSelectElement>("#bot-mode-select");
        const grid = $("#bot-level-grid");
        const total = $("#bot-total");
        const lagWarning = $("#bot-count-warning");

        fillBotModeSelect(modeSelect[0]);

        // (a "Duo" or "Squad" picked before the team size had its own buttons: Normal, at that size)
        const pick = shownBotPick(this.config.get("botModeIdx")!, this.config.get("botTeamMode")!);
        this.config.set("botModeIdx", pick.modeIdx);
        this.config.set("botTeamMode", pick.teamMode);
        modeSelect.val(`${pick.modeIdx}`);

        // solo, duo or squad (faction modes have their own sides, so not for them)
        const sizes = $("#bot-team-size").empty();
        for (const size of TEAM_SIZES) {
            const btn = $("<a>").addClass("team-size-btn").attr("data-team", `${size.teamMode}`).text(size.label);
            btn.on("click", () => {
                this.config.set("botTeamMode", size.teamMode);
                showTeamSize();
                refreshTotal();
            });
            sizes.append(btn);
        }
        const showTeamSize = () => {
            sizes.css("display", teamSizePickable(Number(modeSelect.val())) ? "" : "none");
            sizes.children().each((_, el) => {
                $(el).toggleClass("on", Number(el.dataset.team) === this.config.get("botTeamMode"));
            });
        };
        showTeamSize();

        // first time with the boxes: carry over what the old sliders were set to
        if (!Array.isArray(this.config.get("botLevelCounts")) || this.config.get("botLevelCounts")!.length !== 10) {
            const counts = cleanLevelCounts([]);
            const oldCount = this.config.get("botCount")!;
            const oldLevel = this.config.get("botLevel")!;
            if (oldCount > 0 && oldLevel >= 1 && oldLevel <= 10) {
                counts[oldLevel - 1] = Math.min(oldCount, MAX_LEVEL_BOX_BOTS);
            }
            this.config.set("botLevelCounts", counts);
        }

        const refreshTotal = () => {
            const counts = this.levelCounts();
            const sum = counts.reduce((a, b) => a + b, 0);
            const custom = this.customBots();
            let shown: number;
            if (sum > 0) {
                // custom bots with a level that has no box spot left come on top
                const pool = counts.slice();
                let extra = 0;
                for (const c of custom) {
                    // (same as planBots: its own level's spot, or any spot for "Match level")
                    const i = c.level ? c.level - 1 : pool.findIndex((n) => n > 0);
                    if (i >= 0 && pool[i] > 0) pool[i]--;
                    else extra++;
                }
                shown = Math.min(sum + extra, MAX_LEVEL_BOX_BOTS);
                total.text(`${shown} / ${MAX_LEVEL_BOX_BOTS}`);
                total.attr("title", extra ? `${sum} from the boxes + ${extra} custom` : "");
            } else {
                const mode = resolveBotMode(Number(modeSelect.val()), this.config.get("botTeamMode")!);
                shown = this.getBotCount(mode.mapName, mode.teamMode);
                total.text(`${shown} mixed`);
                total.attr("title", "All boxes empty: the mode's usual number of bots, at mixed levels");
            }
            lagWarning.css("display", shown > LAG_WARNING_BOTS ? "block" : "none");
        };

        grid.empty();
        const boxInputs: Array<JQuery<HTMLInputElement>> = [];
        const start = this.levelCounts();
        for (let lvl = 1; lvl <= 10; lvl++) {
            const box = $("<label>").addClass("bot-level-box").attr("data-level", `${lvl}`);
            const input = $<HTMLInputElement>("<input>").attr({
                type: "number",
                min: 0,
                max: MAX_LEVEL_BOX_BOTS,
                step: 1,
                inputmode: "numeric",
                placeholder: "0",
                "aria-label": `Number of level ${lvl} bots`,
            });
            input.val(start[lvl - 1] ? `${start[lvl - 1]}` : "");
            // typing a number mustn't set off menu hotkeys
            input.on("keydown", (e) => e.stopPropagation());
            input.on("input change", () => {
                const counts = this.levelCounts();
                const others = counts.reduce((a, b) => a + b, 0) - counts[lvl - 1];
                const raw = String(input.val()).trim();
                const typed = Math.max(0, Math.floor(Number(raw) || 0));
                // the whole match holds 400 bots at most: this box can have what the others leave
                const n = Math.min(typed, MAX_LEVEL_BOX_BOTS - others);
                counts[lvl - 1] = n;
                this.config.set("botLevelCounts", counts);
                if (n !== typed || (raw !== "" && raw !== `${n}`)) input.val(n ? `${n}` : "");
                refreshTotal();
            });
            input.on("blur", () => {
                const n = this.levelCounts()[lvl - 1];
                input.val(n ? `${n}` : "");
            });
            box.append($("<span>").text(`Lv ${lvl}`), input);
            grid.append(box);
            boxInputs.push(input);
        }
        refreshTotal();
        this.refreshLevelBoxes = () => {
            const counts = this.levelCounts();
            boxInputs.forEach((input, i) => input.val(counts[i] ? `${counts[i]}` : ""));
            refreshTotal();
        };

        modeSelect.on("change", () => {
            this.config.set("botModeIdx", Number(modeSelect.val()));
            showTeamSize();
            refreshTotal();
        });
    }

    findGame(
        matchArgs: FindGameBody,
        cbs: {
            error: (err: FindGameError) => void;
            success: (matchData: FindGameMatchData) => void;
            ban: (data: FindGameResponse & { type: "banned" }) => void;
        },
    ) {
        let networkFailed = false;
        const findGameImpl = (iter: number, maxAttempts: number, token: string) => {
            if (iter >= maxAttempts) {
                // couldn't even reach the API server
                cbs.error(networkFailed ? "find_game_failed" : "full");
                return;
            }
            const retry = () => {
                setTimeout(() => {
                    helpers.verifyTurnstile(
                        this.siteInfo.info.captchaEnabled && !this.account.loggedIn,
                        (token) => {
                            findGameImpl(iter + 1, maxAttempts, token);
                        },
                    );
                }, 500);
            };
            matchArgs.turnstileToken = token;

            fetch(api.resolveUrl("/api/find_game_v2"), {
                method: "POST",
                body: JSON.stringify(matchArgs),
                headers: {
                    "Content-Type": "application/json; charset=utf-8",
                    // (an account made in the game: the match is tied to it, for its replay)
                    ...gameAccount.headers(),
                },
                credentials: proxy.anyLoginSupported() ? "include" : "omit",
                signal: helpers.abortSignal(10 * 1000),
            }).then(res => res.json()).then((data: FindGameResponse) => {
                if (data.type === "error") {
                    cbs.error(data.error);
                } else if (data.type === "banned") {
                    cbs.ban(data);
                } else if (data.type === "success") {
                    cbs.success(data.res);
                }
            }).catch(() => {
                networkFailed = true;
                retry();
            });
        };

        helpers.verifyTurnstile(
            this.siteInfo.info.captchaEnabled && !this.account.loggedIn,
            (token) => {
                findGameImpl(0, 2, token);
            },
        );
    }

    /** Fetches the replays of online matches that are over by now, then checks again later while any aren't. */
    scheduleReplaySync(delay: number) {
        clearTimeout(this.replaySyncTimer);
        if (!pendingMatches().length) return;
        this.replaySyncTimer = setTimeout(async () => {
            // (not while playing)
            if (this.game?.initialized) return;
            await syncPlayed().catch(() => 0);
            this.scheduleReplaySync(120 * 1000);
        }, delay);
    }

    joinGame(matchData: FindGameMatchData & { spectate?: boolean }) {
        if (!this.game) {
            setTimeout(() => {
                this.joinGame(matchData);
            }, 250);
            return;
        }
        this.game.watchOnly = !!matchData.spectate;
        const urls = [...matchData.urls];

        const joinGameImpl = (urls: string[], matchData: FindGameMatchData) => {
            const url = urls.shift();
            if (!url) {
                this.onJoinGameError("join_game_failed");
                return;
            }
            const onFailure = function() {
                joinGameImpl(urls, matchData);
            };
            this.game!.tryJoinGame(
                url,
                matchData.joinToken,
                onFailure,
            );
        };
        joinGameImpl(urls, matchData);
    }

    tryJoinGameFromParam() {
        const params = new URLSearchParams(window.location.search);
        if (params.has("u") && params.has("jt")) {
            try {
                const urls = atob(params.get("u")!).split(",");
                const joinToken = params.get("jt")!;

                this!.joinGame({ urls, joinToken });
            } catch (e) {
                console.error("Failed to parse join data:", e);
                this.onJoinGameError("join_game_failed");
            }

            params.delete("u");
            params.delete("jt");
            window.history.pushState(
                "",
                "",
                params.size ? `${window.location.pathname}?${params.toString()}` : window.location.pathname,
            );
        }
    }

    getErrorString(err: FindGameError | GameWsDisconnectReason, fallback: "host_closed" | "full") {
        const errMap: Partial<Record<FindGameError | GameWsDisconnectReason, string>> = {
            banned: this.localization.translate("index-ip-banned"),
            behind_proxy: this.localization.translate("index-behind-proxy"),
            find_game_failed: this.localization.translate("index-failed-finding-game"),
            full: this.localization.translate("index-failed-finding-game"),
            host_closed: this.localization.translate("index-host-closed"),
            invalid_captcha: this.localization.translate("index-invalid-captcha"),
            invalid_packet: this.localization.translate("index-invalid-packet"),
            invalid_protocol: this.localization.translate("index-invalid-protocol"),
            invalid_token: this.localization.translate("index-invalid-token"),
            ip_banned: this.localization.translate("index-ip-banned"),
            join_game_failed: this.localization.translate("index-failed-joining-game"),
            player_not_found: this.localization.translate("index-player-not-found"),
            rate_limited: this.localization.translate("index-rate-limited"),
            server_crashed: this.localization.translate("index-server-crashed"),
            server_restart: this.localization.translate("index-server-restart"),
            login_required: this.localization.translate("index-login-required"),
            nothing_to_spectate: "No match in this mode to watch right now: try another mode, or play one.",
        };
        const key = errMap[err] ? err : fallback;
        // couldn't reach or stay in a game: a page refresh usually sorts it out
        const connectionErrors: Array<FindGameError | GameWsDisconnectReason> = [
            "find_game_failed",
            "full",
            "join_game_failed",
            "host_closed",
        ];
        const text = errMap[key]!;
        return connectionErrors.includes(key) ? `${text} (refresh page)` : text;
    }

    onJoinGameError(err: FindGameError) {
        if (err == "invalid_protocol") {
            this.showInvalidProtocolModal();
        }

        // Forcefully set captcha to enabled if we fail the captcha
        // This can happen if it was disabled when the page loaded which would meant it was sending an empty token
        // And we only fetch the state when the page loads...
        if (err === "invalid_captcha") {
            this.siteInfo.info.captchaEnabled = true;
        }
        if (err == "behind_proxy" || err == "banned") {
            this.showErrorModal(err);
        }
        if (err === "login_required") {
            this.showLoginRequiredModal();
            return;
        }

        this.errorMessage = this.getErrorString(err, "full");
        this.quickPlayPendingModeIdx = -1;
        this.teamMenu.leave("join_game_failed");
        this.refreshUi();
    }

    showInvalidProtocolModal() {
        this.refreshModal.show(true);
    }

    showIpBanModal(ban: FindGameResponse & { type: "banned" }) {
        $("#modal-ip-banned-reason").text(`Reason: ${ban.reason}`);

        let expiration = "Duration: indefinite";
        if (!ban.permanent) {
            const expiresIn = new Date(ban.expiresIn);
            const timeLeft = expiresIn.getTime() - Date.now();

            const daysLeft = Math.round(timeLeft / (1000 * 60 * 60 * 24));
            const hoursLeft = Math.round(timeLeft / (1000 * 60 * 60));

            if (daysLeft > 1) {
                expiration = `Expires in: ${daysLeft} days`;
            } else if (hoursLeft > 1) {
                expiration = `Expires in: ${hoursLeft} hours`;
            } else {
                expiration = `Expires in: less than an hour`;
            }
        }

        $("#modal-ip-banned-expiration").text(expiration);

        this.ipBanModal.show(true);

        this.quickPlayPendingModeIdx = -1;
        this.teamMenu.leave("banned");
        this.refreshUi();
    }

    showLoginRequiredModal() {
        this.loginRequiredModal.show(true);

        this.quickPlayPendingModeIdx = -1;
        this.teamMenu.leave("join_game_failed");
        this.refreshUi();
    }

    showErrorModal(err: FindGameError | GameWsDisconnectReason) {
        const text = this.getErrorString(err, "full");
        if (text) {
            this.errorModal.selector.find(".modal-body-text").html(text);
            this.errorModal.show();
        }
    }

    /** In a match: draw fewer (or again more) pixels if the frame rate calls for it (see renderScale.ts). */
    private adjustResolution() {
        if (!this.inMatch) {
            this.inMatch = true;
            this.renderScale.matchStarted();
        }
        const res = this.renderScale.frame(this.pixi!.ticker.elapsedMS);
        if (res === undefined) return;
        this.pixi!.renderer.resolution = res;
        this.pixi!.renderer.resize(device.screenWidth, device.screenHeight);
    }

    update() {
        const dt = math.clamp(this.pixi!.ticker.elapsedMS / 1000, 0.001, 1 / 8);
        this.pingTest.update(dt);
        if (!this.checkedPingTest && this.pingTest.isComplete()) {
            if (!this.config.get("regionSelected")) {
                const region = this.pingTest.getRegion();

                if (region) {
                    this.config.set("region", region);
                    this.setDOMFromConfig();
                }
            }
            this.checkedPingTest = true;
        }
        this.resourceManager!.update(dt);
        this.audioManager.update(dt);
        this.ambience.update(dt, this.audioManager, !this.active);

        // Game update
        if (this.game?.initialized && this.game.m_playing) {
            if (this.active) {
                this.setAppActive(false);
                this.setPlayLockout(true);
            }
            this.game.update(dt);
            this.adjustResolution();
        } else {
            this.inMatch = false;
        }

        // LoadoutDisplay update
        if (this.active && this.loadoutDisplay && this.game && !this.game.initialized) {
            if (this.loadoutMenu.active) {
                if (!this.loadoutDisplay.initialized) {
                    this.loadoutDisplay.init();
                }
                this.loadoutDisplay.show();
                this.loadoutDisplay.update(dt, this.hasFocus);
            } else {
                this.loadoutDisplay.hide();
            }
        }
        if (!this.active && this.loadoutMenu.active) {
            this.loadoutMenu.hide();
        }
        if (this.active) {
            this.pass?.update(dt);
        }
        this.input!.flush();
    }
}

const App = new Application();

function onPageLoad() {
    App.domContentLoaded = true;
    App.tryLoad();
}

document.addEventListener("DOMContentLoaded", onPageLoad);
window.addEventListener("load", onPageLoad);
window.addEventListener("unload", (_e) => {
    App.onUnload();
});
if (window.location.hash == "#_=_") {
    window.location.hash = "";
    history.pushState("", document.title, window.location.pathname);
}
window.addEventListener("resize", () => {
    App.onResize();
});
window.addEventListener("orientationchange", () => {
    App.onResize();
});
window.addEventListener("hashchange", () => {
    App.tryJoinTeam(false);
});
window.addEventListener("beforeunload", (e) => {
    if (App.game?.warnPageReload()) {
        // In new browsers, dialogText is overridden by a generic string
        const dialogText = "Do you want to reload the game?";
        e.returnValue = dialogText;
        return dialogText;
    }
});
window.addEventListener("focus", () => {
    App.hasFocus = true;
});
window.addEventListener("blur", () => {
    App.hasFocus = false;
});

// Vercel visitor counts; the script only exists on Vercel deployments
if (IS_VERCEL) {
    injectAnalytics({ mode: "production" });
}

const reportedErrors: string[] = [];
window.onerror = function(msg, url, lineNo, columnNo, error) {
    msg = msg || "undefined_error_msg";
    const stacktrace = error ? error.stack : "";

    // don't report useless errors lol
    if (!url || lineNo === undefined || columnNo === undefined) return;

    // ignore errors not generated by our code
    // and also weird errors that don't have a .js file
    if (!url.startsWith(location.href) || !/.js|.ts/.test(url)) return;

    // ignore scrappers
    if (/googlebot|bingbot|yandexbot|mediapartners-google/gi.test(navigator.userAgent)) return;

    const errObj = {
        msg,
        id: App.sessionId,
        url,
        line: lineNo,
        column: columnNo,
        stacktrace,
        browser: navigator.userAgent,
        protocol: GameConfig.protocolVersion,
        clientGitVersion: GIT_VERSION,
        serverGitVersion: App.siteInfo.info.gitRevision,
    };
    const errStr = JSON.stringify(errObj);

    // Don't report the same error multiple times
    if (!reportedErrors.includes(errStr)) {
        reportedErrors.push(errStr);
        errorLogManager.logWindowOnError(errObj);
    }
};
