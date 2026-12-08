"""GDC adapter: seeded-defect tests paired with clean controls. Synthetic rows only."""

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from lacuna_informatics.cohort import CohortQuery, count, raw_count  # noqa: E402
from lacuna_informatics.gdc import GdcSpec, load_gdc, load_gene_flags  # noqa: E402
from lacuna_informatics.i2b2 import LoadError, Store  # noqa: E402

CASES = (
    "case_id\tgender\tvital_status\tage_days\tnote\n"
    "P1\tFemale\tAlive\t20000\tx\n"
    "P1\tFemale\talive\t20000\ty\n"
    "P2\tMale\tNot Reported\t'--\tz\n"
    "P3\t'--\tAlive\t25000\tz\n"
)
SPEC = GdcSpec(
    id_col="case_id",
    sex_col="gender",
    categorical=("vital_status",),
    numeric={"age_days": "d"},
    ignored=("note",),
    creates_patients=True,
)
FOLLOW = "case_id\tresponse\tdays\nP1\tPR\t30\nP1\tPR\t90\nP2\tCR\t60\n"
FSPEC = GdcSpec(
    id_col="case_id",
    categorical=("response",),
    numeric={"days": "d"},
    repeating=True,
)
KW = dict(release="test-1", data_class="synthetic")
MAF = "#version 2.4\nHugo_Symbol\tbarcode\nKRAS\tP1_BM\nKRAS\tP1_BM\nNRAS\tP2_BM\n"
MKW = dict(
    id_col="barcode",
    gene_col="Hugo_Symbol",
    case_id=lambda b: b.split("_")[0],
    **KW,
)


def write(tmp_path: Path, name: str, text: str) -> Path:
    p = tmp_path / name
    p.write_text(text, encoding="utf-8")
    return p


def q(*concepts):
    return CohortQuery.from_json({
        "expectedResultType": "COUNT",
        "panels": [{"concepts": list(concepts)}],
    })


def test_patient_level_load_dedupes_and_merges_case(tmp_path):
    s = Store()
    rep = load_gdc(
        s, write(tmp_path, "c.tsv", CASES), SPEC, expected_patients=3, **KW
    )
    assert (rep.patients, rep.facts, rep.missing_cells) == (3, 5, 2)
    assert s.con.execute(
        "SELECT sex_cd, birth_year FROM patient_dimension ORDER BY patient_num"
    ).fetchall() == [
        ("female", None),
        ("male", None),
        (None, None),
    ]
    n, mean = s.con.execute(
        "SELECT COUNT(DISTINCT patient_num), AVG(nval_num) FROM observation_fact "
        "WHERE concept_cd=? AND modifier_cd=?",
        ["GDC:age_days", "@"],
    ).fetchone()
    assert (n, mean) == (2, 22500.0)
    assert raw_count(s, q("GDC:vital_status:alive")) == 2
    assert raw_count(s, q("GDC:vital_status:not_reported")) == 1
    assert s.con.execute(
        "SELECT COUNT(*) FROM observation_fact WHERE start_date IS NOT NULL"
    ).fetchone()[0] == 0


def test_concept_names_are_codes_without_spaces(tmp_path):
    s = Store()
    load_gdc(s, write(tmp_path, "c.tsv", CASES), SPEC, **KW)
    load_gene_flags(
        s, write(tmp_path, "m.maf", MAF), assayed=["P1", "P2"], **MKW
    )
    names = {
        r[0]
        for r in s.con.execute(
            "SELECT name_char FROM concept_dimension"
        ).fetchall()
    }
    assert names and all(":" in n and " " not in n for n in names)


def test_small_cells_stay_suppressed_on_display(tmp_path):
    s = Store()
    load_gdc(s, write(tmp_path, "c.tsv", CASES), SPEC, **KW)
    assert count(s, q("GDC:vital_status:alive")) == {
        "count": None,
        "display": "1 to 10",
        "suppressed": True,
    }


def test_repeating_rows_get_instances(tmp_path):
    s = Store()
    load_gdc(s, write(tmp_path, "c.tsv", CASES), SPEC, **KW)
    rep = load_gdc(s, write(tmp_path, "f.tsv", FOLLOW), FSPEC, **KW)
    assert rep.facts == 6
    assert s.con.execute(
        "SELECT instance_num, nval_num FROM observation_fact WHERE patient_num=1 "
        "AND concept_cd='GDC:days' ORDER BY instance_num"
    ).fetchall() == [(1, 30.0), (2, 90.0)]


@pytest.mark.parametrize(
    "text,spec,match",
    [
        (CASES.replace("note", "surprise"), SPEC, "not in file"),
        (CASES, GdcSpec(id_col="case_id", creates_patients=True), "unmapped"),
        (
            CASES.replace(
                "P1\tFemale\talive\t20000\ty", "P1\tFemale\tDead\t20000\ty"
            ),
            SPEC,
            "conflicting",
        ),
        (CASES.replace("25000", "old"), SPEC, "not numeric"),
        (CASES.replace("Not Reported", "???"), SPEC, "no usable characters"),
        (FOLLOW, FSPEC, "unknown patient"),
    ],
)
def test_fails_closed_and_rolls_back(tmp_path, text, spec, match):
    s = Store()
    with pytest.raises(LoadError, match=match):
        load_gdc(s, write(tmp_path, "x.tsv", text), spec, **KW)
    assert s._pnum == {}
    for table in ("patient_dimension", "observation_fact", "concept_dimension"):
        assert s.con.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] == 0


def test_rejects_bad_class_release_count_and_reload(tmp_path):
    p = write(tmp_path, "c.tsv", CASES)
    with pytest.raises(LoadError, match="data_class"):
        load_gdc(Store(), p, SPEC, release="r", data_class="phi")
    with pytest.raises(LoadError, match="release"):
        load_gdc(Store(), p, SPEC, release=" ", data_class="synthetic")
    with pytest.raises(LoadError, match="expected 995"):
        load_gdc(Store(), p, SPEC, expected_patients=995, **KW)
    s = Store()
    load_gdc(s, p, SPEC, **KW)
    before = s.con.execute("SELECT COUNT(*) FROM observation_fact").fetchone()[0]
    with pytest.raises(LoadError, match="already loaded"):
        load_gdc(s, p, SPEC, **KW)
    assert s.con.execute("SELECT COUNT(*) FROM observation_fact").fetchone()[0] == before


def test_gene_flags_carry_an_assayed_denominator(tmp_path):
    s = Store()
    load_gdc(s, write(tmp_path, "c.tsv", CASES), SPEC, **KW)
    rep = load_gene_flags(
        s, write(tmp_path, "m.maf", MAF), assayed=["P1", "P2"], **MKW
    )
    assert rep.facts == 4  # two markers, KRAS for P1, NRAS for P2
    assert raw_count(s, q("GDCMUT:_assayed")) == 2  # P3 is unknown, not wild type
    assert raw_count(s, q("GDCMUT:KRAS")) == 1


@pytest.mark.parametrize(
    "maf,assayed,match",
    [
        ("Hugo_Symbol\tbarcode\nTP53\tP9_BM\n", ["P1"], "unknown patient"),
        ("Hugo_Symbol\tbarcode\nTP53\tP3_BM\n", ["P1"], "not in the assayed list"),
        ("Hugo_Symbol\tbarcode\nTP 53\tP1_BM\n", ["P1"], "not a valid code"),
        (MAF, [], "assayed case list is required"),
        (MAF, ["P1", "P2", "P9"], "not a loaded patient"),
    ],
)
def test_gene_flags_fail_closed(tmp_path, maf, assayed, match):
    s = Store()
    load_gdc(s, write(tmp_path, "c.tsv", CASES), SPEC, **KW)
    before = s.con.execute("SELECT COUNT(*) FROM observation_fact").fetchone()[0]
    with pytest.raises(LoadError, match=match):
        load_gene_flags(
            s, write(tmp_path, "m.maf", maf), assayed=assayed, **MKW
        )
    assert s.con.execute("SELECT COUNT(*) FROM observation_fact").fetchone()[0] == before
