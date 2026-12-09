"""対象会議・ジャーナルの定義。

Semantic Scholar の正規化 venue 名を使う。OpenAlex は ACM 会議論文の venue 情報が
欠落しているため(実測: CHI 2019 論文の primary_location.source が null)、
コーパスの「どの会議か」の判定には使えない。詳細は docs/data-sources.md。

s2_name は probe_venues.py で実測した値(2026-07-29 時点)。
total は同時点の bulk search 件数で、参考値。

注意: bulk search の `venue` パラメータは**カンマ区切りリスト**として解釈されるため、
venue 名に含まれるコンマで分割されて 0 件になる。`search_venue()` でコンマを除去する。
(実測: TEI の正式名にコンマが2個あり、そのままでは total=0、除去で 1995 件)
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Venue:
    key: str  # 内部で使う短い ID
    s2_name: str  # Semantic Scholar の正規化 venue 名(実測値)
    label: str  # 表示用
    approx_total: int  # 2026-07-29 時点の bulk search 件数(参考)
    # その venue の代表論文の DOI。probe_venues.py が s2_name の実測に使う。
    # 実測済みなら None でよい(HCI 13 venue は実測済みのため削除済み)。
    probe_doi: str | None = None
    # 年内での**おおよその開催月**。レイアウトが年内の x 方向の並びに使う
    # (地図を左から右に読むと、その年の学会が開かれた順になる)。
    # 年によって前後するので概略で十分。常時刊行のジャーナルは暦月を持たないので、
    # 関連する会議の時期(IMWUT→UbiComp、TOG→SIGGRAPH)か年半ばに置く。
    month: float = 6.0
    # S2 が同じ会議を別の正規化名でも持っていることがある(改称・表記ゆれ)。
    # 実例: DIS は 2026 から "Symposium on ..." に変わり、"Conference on ..." には
    # 2025 までしか入らなくなった。両方を引かないと最新年が丸ごと欠ける。
    aliases: tuple[str, ...] = ()
    # S2 の venue クラスタが汚れているとき、DOI 接頭辞で足切りする。
    # 実例: DIS の "Symposium on ..." には物理・人口統計の論文まで同じ venue 名で
    # 入っており(S2 側のメタデータ誤り)、venue 名では区別できない。ACM 会議なので
    # 10.1145/ を要求すれば確実に分かれる。必要な venue にだけ設定する。
    doi_prefix: str | None = None

    @property
    def search_names(self) -> list[str]:
        """bulk search に投げる名前すべて(コンマは除去済み)。"""
        return [n.replace(",", "") for n in (self.s2_name, *self.aliases)]

    @property
    def search_venue(self) -> str:
        """bulk search に渡す形。コンマはリスト区切りとして解釈されるので除去する。"""
        return self.s2_name.replace(",", "")


# DOI families for proceedings whose S2 clusters also contain repository
# deposits, unrelated journals or books. Apply at graph construction so that
# records already held in the OpenAlex cache follow the same rule.
PROCEEDINGS_DOIS = {
    "chi": ("10.1145/",),
    "group": ("10.1145/",),
    "hri": ("10.1145/", "10.1109/hri", "10.5555/"),
}


def proceedings_doi_allowed(venue: str, doi: str | None) -> bool:
    prefixes = PROCEEDINGS_DOIS.get(venue)
    return prefixes is None or (doi or "").lower().startswith(prefixes)


VENUES: list[Venue] = [
    Venue("chi", "International Conference on Human Factors in Computing Systems", "CHI", 15435, month=5),
    Venue("pacmhci", "Proc. ACM Hum. Comput. Interact.", "PACM HCI", 3699, month=11.5),
    Venue("uist", "ACM Symposium on User Interface Software and Technology", "UIST", 3261, month=10.5),
    Venue("dis", "Conference on Designing Interactive Systems", "DIS", 2441, month=7,
          aliases=("Symposium on Designing Interactive Systems",), doi_prefix="10.1145/"),
    Venue("iui", "International Conference on Intelligent User Interfaces", "IUI", 2108, month=3),
    Venue("cscw", "Conference on Computer Supported Cooperative Work", "CSCW", 2019, month=11.2),
    Venue("tei", "International Conference on Tangible, Embedded, and Embodied Interaction", "TEI", 1995, month=2),
    Venue("imwut", "Proceedings of the ACM on Interactive Mobile Wearable and Ubiquitous Technologies", "IMWUT", 1861, month=8.5),
    Venue("ubicomp", "Ubiquitous Computing", "UbiComp", 1710, month=9),
    Venue("chiplay", "ACM SIGCHI Annual Symposium on Computer-Human Interaction in Play", "CHI PLAY", 1240, month=11),
    Venue("mobilehci", "International Conference on Human-Computer Interaction with Mobile Devices and Services", "MobileHCI", 937, month=9.5),
    Venue("tochi", "ACM Trans. Comput. Hum. Interact.", "TOCHI", 760, month=12,
          aliases=("TCHI",)),   # 2004〜2013 年ごろの号は S2 では "TCHI" に入っている
    # --- 2026-09-26 に追加: SIGCHI が主催・共催する会議(sigchi.org/conferences の一覧)を
    #     すべて入れる。S2 に無いもの(SUI、IH、EduCHI、CritiCo)と、S2 の記録が学術誌に
    #     なっているもの(CI)は入れられない。件数は同日の bulk search 実測。
    Venue("idc", "Interaction Design and Children", "IDC", 2685, month=6.5),
    Venue("cc", "Creativity and Cognition", "C&C", 1434, month=6.3, aliases=("Creativity & Cognition",)),
    Venue("autoui", "Automotive User Interfaces and Interactive Vehicular Applications", "AutoUI", 1157, month=9.3),
    Venue("etra", "Eye Tracking Research & Application", "ETRA", 1189, month=6.2),
    Venue("vrst", "Virtual Reality Software and Technology", "VRST", 1840, month=11.3),
    # ISS(旧 ITS)は S2 のクラスタが汚れている(IEEE ISS や Springer の本が混ざる)ので ACM の DOI に限る。
    # 2021 年以降は PACM HCI に入る。
    Venue("iss", "ISS", "ISS", 701, month=11.4, aliases=("Interactive Tabletops and Surfaces",), doi_prefix="10.1145/"),
    Venue("eics", "EICS", "EICS", 682, month=6.4),
    Venue("group", "International Conference on Supporting Group Work", "GROUP", 947, month=10.2),
    Venue("icmi", "International Conference on Multimodal Interaction", "ICMI", 2721, month=10.3),
    Venue("umap", "UMAP", "UMAP", 1777, month=7.0, doi_prefix="10.1145/"),   # 2016 年以降の ACM 刊行分(それ以前は Springer)
    Venue("recsys", "ACM Conference on Recommender Systems", "RecSys", 2240, month=9.4),
    Venue("imx", "TVX", "IMX", 204, month=6.6),   # 旧 TVX。IMX 名では S2 に無い
    Venue("iswc", "International Symposium on Wearable Computers", "ISWC", 336, month=9.1),
    Venue("compass", "COMPASS", "COMPASS", 564, month=7.5, doi_prefix="10.1145/"),
    Venue("cui", "CUI", "CUI", 437, month=7.2, doi_prefix="10.1145/"),
    Venue("scf", "Symposium on Computational Fabrication", "SCF", 159, month=10.4),
    Venue("hri", "Human-Robot Interaction", "HRI", 4500, month=3),   # ACM/IEEE 共催。拡張からコアへ移した
]

VENUES_BY_KEY = {v.key: v for v in VENUES}

# --- 拡張 venue(引用結合フィルタで部分収録) ---
# コアの13会場と違い全論文は入れない: コアと引用リンクが1本以上ある論文だけを
# 拡張ビルド(build_graph --extended → data/viz-ext)に収録する。
# 名前と件数は 2026-07-30 に bulk search で実測。
# SIGGRAPH は 2003 年以降 TOG 掲載になるため、会議録と TOG の両方が要る。
EXTRA_VENUES: list[Venue] = [
    # ASSETS は SIGACCESS 主催なので規則上はコアに入らない。引用結合で拡張に入れる。
    Venue("assets", "International ACM SIGACCESS Conference on Computers and Accessibility", "ASSETS", 2198, month=10),
    Venue("ieeevr", "IEEE Virtual Reality Conference", "IEEE VR", 2623, month=3.5),
    Venue("ismar", "International Symposium on Mixed and Augmented Reality", "ISMAR", 1213, month=10.1),
    Venue("siggraph", "International Conference on Computer Graphics and Interactive Techniques", "SIGGRAPH", 9307, month=8),
    Venue("tog", "ACM Transactions on Graphics", "TOG", 5020, month=8.2),
    Venue("ijhcs", "Int. J. Hum. Comput. Stud.", "IJHCS", 2803, month=6),
    Venue("toh", "IEEE Transactions on Haptics", "ToH", 1162, month=6.5),
]

EXTRA_KEYS = {v.key for v in EXTRA_VENUES}
VENUES_BY_KEY.update({v.key: v for v in EXTRA_VENUES})
CORE_KEYS = {v.key for v in VENUES}

# 注記:
# - CSCW は 2017 以降 PACM HCI に移行しているため、`cscw` と `pacmhci` の両方が必要。
#   PACM HCI には EICS / ISS / CHI PLAY も含まれるので、CSCW だけを厳密に取り出したい場合は
#   別途 issue 単位の判別が要る。今は「HCI コーパス」としてまとめて入れる。
# - UbiComp / IMWUT も同様に 2017 前後で分割されている。
