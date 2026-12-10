"""Database-boundary tests: DSN redaction and connection error mapping."""

from __future__ import annotations

import unittest
from types import SimpleNamespace
from unittest import mock

from lacuna_ct import aact_db
from lacuna_ct.aact_errors import AactConfigError, AactConnectionError


class RedactDsnTest(unittest.TestCase):
    def test_url_credentials_are_removed(self) -> None:
        redacted = aact_db.redact_dsn("postgresql://user:s3cret@db.example.org:5432/aact")
        self.assertEqual(redacted, "postgresql://db.example.org:5432/aact")
        self.assertNotIn("s3cret", redacted)
        self.assertNotIn("user", redacted)

    def test_url_without_port(self) -> None:
        self.assertEqual(aact_db.redact_dsn("postgresql://u:p@localhost/aact"), "postgresql://localhost/aact")

    def test_keyword_password_is_masked(self) -> None:
        redacted = aact_db.redact_dsn("host=localhost dbname=aact user=me password='s3 cret'")
        self.assertNotIn("s3", redacted)
        self.assertIn("password=***", redacted)
        self.assertIn("dbname=aact", redacted)

    def test_escaped_quote_in_keyword_password_is_masked(self) -> None:
        redacted = aact_db.redact_dsn(r"host=localhost password='top\'secret suffix' dbname=aact")
        self.assertNotIn("secret", redacted)
        self.assertNotIn("top", redacted)
        self.assertIn("password=***", redacted)
        self.assertIn("dbname=aact", redacted)
        self.assertIn("host=localhost", redacted)

    def test_unparseable_url_is_not_echoed(self) -> None:
        self.assertEqual(aact_db.redact_dsn("postgresql://u:p@host:notaport/aact"), "<unparseable dsn>")


class DefaultConnectTest(unittest.TestCase):
    def test_missing_driver_is_a_config_error(self) -> None:
        with mock.patch.object(aact_db, "_DRIVER", None), self.assertRaises(AactConfigError):
            aact_db.default_connect("postgresql://u:p@localhost/aact")

    def test_driver_failure_is_wrapped_without_credentials(self) -> None:
        class DriverError(Exception):
            pass

        def refuse(dsn: str) -> None:
            raise DriverError(f"could not connect with {dsn}")

        driver = SimpleNamespace(connect=refuse, Error=DriverError)
        with mock.patch.object(aact_db, "_DRIVER", driver), mock.patch.object(
            aact_db, "DB_ERRORS", (DriverError,)
        ), self.assertRaises(AactConnectionError) as caught:
            aact_db.default_connect("postgresql://u:s3cret@localhost:5432/aact")
        self.assertNotIn("s3cret", str(caught.exception))
        self.assertIn("localhost:5432/aact", str(caught.exception))
        self.assertIsInstance(caught.exception.__cause__, DriverError)

    def test_successful_connection_is_returned(self) -> None:
        sentinel = object()
        driver = SimpleNamespace(connect=lambda dsn: sentinel, Error=Exception)
        with mock.patch.object(aact_db, "_DRIVER", driver):
            self.assertIs(aact_db.default_connect("postgresql://localhost/aact"), sentinel)


if __name__ == "__main__":
    unittest.main()
