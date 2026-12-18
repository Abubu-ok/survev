import $ from "jquery";
import { type MapDefKey, MapDefs } from "../../shared/defs/mapDefs.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import type { SiteInfoRes } from "../../shared/types/api.ts";
import { api } from "./api.ts";
import type { ConfigManager } from "./config.ts";
import { device } from "./device.ts";
import type { Localization } from "./ui/localization.ts";

/** Game modes for builds without a game server (offline matches vs bots). Keep in sync with configDefaults.ts */
export const OFFLINE_MODES: SiteInfoRes["modes"] = [
    { mapName: "main", teamMode: TeamMode.Solo, enabled: true },
    { mapName: "main", teamMode: TeamMode.Duo, enabled: true },
    { mapName: "faction_multi", teamMode: TeamMode.Squad, enabled: true },
];

export class SiteInfo {
    info = {} as SiteInfoRes;
    loaded = false;

    constructor(
        public config: ConfigManager,
        public localization: Localization,
    ) {
    }

    load() {
        const locale = this.localization.getLocale();

        const mainSelector = $("#server-opts");
        const teamSelector = $("#team-server-opts");

        for (const region in GAME_REGIONS) {
            const data = GAME_REGIONS[region];
            const name = this.localization.translate(data.l10n);
            const elm = `<option value='${region}' data-l10n='${data.l10n}' data-label='${name}'>${name}</option>`;
            mainSelector.append(elm);
            teamSelector.append(elm);
        }

        // Static-only build with no game servers: every match is played offline vs bots
        if (Object.keys(GAME_REGIONS).length === 0) {
            const elm = `<option value='offline'>Offline (vs bots)</option>`;
            mainSelector.append(elm);
            teamSelector.append(elm);
            this.info = {
                modes: OFFLINE_MODES,
                pops: {},
                twitch: [],
            } as unknown as SiteInfoRes;
            this.loaded = true;
            this.updatePageFromInfo();
            $("#btn-join-team, #btn-create-team").hide();
            return;
        }

        const siteInfoUrl = api.resolveUrl(`/api/site_info?language=${locale}`);
        fetch(siteInfoUrl).then(res => res.json()).then((data: SiteInfoRes) => {
            this.info = data || {};
            this.loaded = true;
            this.updatePageFromInfo();
        }).catch((err) => {
            // no API server reachable, offline mode (vs bots) still works
            console.warn("Failed to load site info:", err);
        });
    }

    /** Fetches the player counts again, without touching the rest of the page */
    refreshPops() {
        if (!this.loaded || Object.keys(GAME_REGIONS).length === 0) return;
        const siteInfoUrl = api.resolveUrl(`/api/site_info?language=${this.localization.getLocale()}`);
        fetch(siteInfoUrl).then(res => res.json()).then((data: SiteInfoRes) => {
            this.info.pops = data.pops;
            this.updatePops();
        }).catch(() => {
            // an old count is worse than none
            $("#players-online").hide();
        });
    }

    private updatePops() {
        const pops = this.info.pops;
        if (!pops) return;

        const regions = Object.keys(pops);
        let total = 0;
        for (let i = 0; i < regions.length; i++) {
            const region = regions[i];
            const data = pops[region];
            total += data.playerCount;
            const sel = $("#server-opts").children(`option[value="${region}"]`);
            const players = this.localization.translate("index-players");
            sel.text(`${sel.data("label")} [${data.playerCount} ${players}]`);
        }

        $("#players-online-count").text(total);
        $("#players-online").toggle(regions.length > 0);
    }

    getGameModeStyles() {
        const availableModes = [];
        const modes = this.info.modes || [];
        for (let i = 0; i < modes.length; i++) {
            const mode = modes[i];
            const mapDef = (MapDefs[mode.mapName as MapDefKey] || MapDefs.main)
                .desc;
            const buttonText = mapDef.buttonText
                ? mapDef.buttonText
                : GameConfig.TeamModeToString[mode.teamMode];
            availableModes.push({
                icon: mapDef.icon,
                buttonCss: mapDef.buttonCss,
                buttonText,
                enabled: mode.enabled,
            });
        }
        return availableModes;
    }

    updatePageFromInfo() {
        if (this.loaded) {
            const getGameModeStyles = this.getGameModeStyles();
            for (let i = 0; i < getGameModeStyles.length; i++) {
                const style = getGameModeStyles[i];
                const selector = `index-play-${style.buttonText}`;
                const btn = $(`#btn-start-mode-${i}`);
                btn.data("l10n", selector);
                btn.html(this.localization.translate(selector));
                if (style.icon || style.buttonCss) {
                    if (i == 0) {
                        btn.addClass("btn-custom-mode-no-indent");
                    } else {
                        btn.addClass("btn-custom-mode-main");
                    }
                    btn.addClass(style.buttonCss);
                    btn.css({
                        "background-image": `url(${style.icon})`,
                    });
                }
                const l = $(`#btn-team-queue-mode-${i}`);
                if (l.length) {
                    const c = `index-${style.buttonText}`;
                    l.data("l10n", c);
                    l.html(this.localization.translate(c));
                    if (style.icon) {
                        l.addClass("btn-custom-mode-select");
                        l.css({
                            "background-image": `url(${style.icon})`,
                        });
                    }
                }

                btn.toggle(style.enabled);
            }
            const supportsTeam = this.info.modes.some((s) => s.enabled && s.teamMode > 1);
            $("#btn-join-team, #btn-create-team").toggle(supportsTeam);

            this.updatePops();
            let hasTwitchStreamers = false;
            const featuredStreamersElem = $("#featured-streamers");
            const streamerList = $(".streamer-list");
            if (!device.mobile && this.info.twitch) {
                streamerList.empty();
                for (let i = 0; i < this.info.twitch.length; i++) {
                    const streamer = this.info.twitch[i];
                    const template = $("#featured-streamer-template").clone();
                    template
                        .attr("class", "featured-streamer streamer-tooltip")
                        .attr("id", "");
                    const link = template.find("a");
                    const text = this.localization.translate(
                        streamer.viewers == 1 ? "index-viewer" : "index-viewers",
                    );
                    link.html(
                        `${streamer.name} <span>${streamer.viewers} ${text}</span>`,
                    );
                    link.css("background-image", `url(${streamer.img})`);
                    link.attr("href", streamer.url);
                    streamerList.append(template);
                    hasTwitchStreamers = true;
                }
            }
            featuredStreamersElem.css(
                "visibility",
                hasTwitchStreamers ? "visible" : "hidden",
            );

            const featuredYoutuberElem = $("#featured-youtuber");
            const displayYoutuber = this.info.youtube;
            if (displayYoutuber) {
                $(".btn-youtuber")
                    .attr("href", this.info.youtube.link)
                    .html(this.info.youtube.name);
            }
            featuredYoutuberElem.css("display", displayYoutuber ? "block" : "none");

            const mapDef = MapDefs[this.info.clientTheme];
            if (mapDef) {
                this.config.set("clientTheme", this.info.clientTheme);
                this.config.set("cachedBgImg", mapDef.desc.backgroundImg);
                const bg = document.getElementById("background");
                if (bg) {
                    bg.style.backgroundImage = `url(${mapDef.desc.backgroundImg})`;
                }
            }
        }
    }
}
