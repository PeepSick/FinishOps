from invoice import total_hours
def test_total():
    assert total_hours([{"hours": "1.5"}, {"hours": "2"}]) == 3.5
